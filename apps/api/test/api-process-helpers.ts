import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import net, { type AddressInfo, type Socket } from 'node:net';
import path from 'node:path';

type RedisFixtureMode = 'ready' | 'gated' | 'refusing' | 'unresponsive';

interface PendingCommand {
  socket: Socket;
  args: string[];
}

export interface RedisFixture {
  readonly url: string;
  readonly firstConnectionAcceptedAt: Promise<number>;
  readonly firstCommand: Promise<string[]>;
  activeConnections(): number;
  release(): void;
  close(): Promise<void>;
}

export interface ApiProcess {
  readonly child: ChildProcessWithoutNullStreams;
  readonly output: () => string;
  readonly exitedAt: () => number | undefined;
}

function readLine(buffer: Buffer, offset: number) {
  const end = buffer.indexOf('\r\n', offset);
  if (end < 0) return undefined;

  return {
    value: buffer.toString('utf8', offset, end),
    nextOffset: end + 2,
  };
}

function readCommand(buffer: Buffer) {
  if (buffer.length === 0) return undefined;

  if (buffer[0] !== 42) {
    const line = readLine(buffer, 0);
    if (!line) return undefined;
    return { args: line.value.split(/\s+/), nextOffset: line.nextOffset };
  }

  const countLine = readLine(buffer, 1);
  if (!countLine) return undefined;
  const count = Number(countLine.value);
  if (!Number.isInteger(count) || count < 0) return undefined;

  const args: string[] = [];
  let offset = countLine.nextOffset;

  for (let index = 0; index < count; index += 1) {
    if (buffer[offset] !== 36) return undefined;
    const lengthLine = readLine(buffer, offset + 1);
    if (!lengthLine) return undefined;
    const length = Number(lengthLine.value);
    if (!Number.isInteger(length) || length < 0) return undefined;

    const valueStart = lengthLine.nextOffset;
    const valueEnd = valueStart + length;
    if (buffer.length < valueEnd + 2) return undefined;

    args.push(buffer.toString('utf8', valueStart, valueEnd));
    offset = valueEnd + 2;
  }

  return { args, nextOffset: offset };
}

function readCommands(buffer: Buffer) {
  const commands: Array<{ args: string[]; nextOffset: number }> = [];
  let offset = 0;

  while (offset < buffer.length) {
    const command = readCommand(buffer.subarray(offset));
    if (!command) break;
    commands.push({
      args: command.args,
      nextOffset: offset + command.nextOffset,
    });
    offset += command.nextOffset;
  }

  return { commands, rest: buffer.subarray(offset) };
}

function redisReply(args: string[]) {
  const command = args[0]?.toUpperCase();
  if (command === 'PING') return '+PONG\r\n';
  if (command === 'HELLO') {
    return [
      '%7\r\n',
      '+server\r\n+redis\r\n',
      '+version\r\n+7.2.0\r\n',
      '+proto\r\n:3\r\n',
      '+id\r\n:1\r\n',
      '+mode\r\n+standalone\r\n',
      '+role\r\n+master\r\n',
      '+modules\r\n*0\r\n',
    ].join('');
  }
  if (command === 'INFO') return '$0\r\n\r\n';
  return '+OK\r\n';
}

export async function startRedisFixture(
  mode: RedisFixtureMode,
): Promise<RedisFixture> {
  const sockets = new Set<Socket>();
  const buffers = new WeakMap<Socket, Buffer>();
  const queued: PendingCommand[] = [];
  let released = mode === 'ready';
  let resolveFirstConnectionAccepted!: (time: number) => void;
  let resolveFirstCommand!: (args: string[]) => void;
  let connectedResolved = false;
  let firstCommandResolved = false;

  const firstConnectionAcceptedAt = new Promise<number>((resolve) => {
    resolveFirstConnectionAccepted = resolve;
  });
  const firstCommand = new Promise<string[]>((resolve) => {
    resolveFirstCommand = resolve;
  });

  const server = net.createServer((socket) => {
    sockets.add(socket);
    if (!connectedResolved) {
      connectedResolved = true;
      resolveFirstConnectionAccepted(Date.now());
    }

    if (mode === 'refusing') {
      socket.destroy();
      return;
    }

    socket.on('data', (chunk) => {
      if (mode === 'unresponsive') return;

      const parsed = readCommands(
        Buffer.concat([buffers.get(socket) ?? Buffer.alloc(0), chunk]),
      );
      buffers.set(socket, parsed.rest);

      for (const command of parsed.commands) {
        const args = command.args;
        if (!firstCommandResolved) {
          firstCommandResolved = true;
          resolveFirstCommand(args);
        }

        if (mode === 'gated' && !released) {
          queued.push({ socket, args });
        } else {
          socket.write(redisReply(args));
        }
      }
    });

    socket.on('close', () => sockets.delete(socket));
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });

  const address = server.address() as AddressInfo;

  return {
    url: `redis://127.0.0.1:${address.port}`,
    firstConnectionAcceptedAt,
    firstCommand,
    activeConnections: () => sockets.size,
    release() {
      released = true;
      for (const command of queued.splice(0)) {
        if (!command.socket.destroyed) {
          command.socket.write(redisReply(command.args));
        }
      }
    },
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

export function getAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo;
      server.close((error) => {
        if (error) reject(error);
        else resolve(address.port);
      });
    });
  });
}

export function startApiProcess(options: {
  port: number;
  redisUrl: string;
  trustedOrigins: string;
  databaseUrl?: string;
}): ApiProcess {
  const appRoot = path.resolve(__dirname, '..');
  const mainFile = path.join(appRoot, 'src', 'main.ts');
  const child = spawn(
    process.execPath,
    ['-r', 'ts-node/register', '-r', 'tsconfig-paths/register', mainFile],
    {
      cwd: appRoot,
      env: {
        ...process.env,
        PORT: String(options.port),
        DATABASE_URL: options.databaseUrl ?? process.env.TEST_DATABASE_URL,
        REDIS_URL: options.redisUrl,
        TRUSTED_ORIGINS: options.trustedOrigins,
        NODE_ENV: 'test',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
  child.stdin.end();

  let output = '';
  let exitedAt: number | undefined;
  child.stdout.on('data', (chunk: Buffer) => {
    output += chunk.toString('utf8');
  });
  child.stderr.on('data', (chunk: Buffer) => {
    output += chunk.toString('utf8');
  });
  child.once('exit', () => {
    exitedAt = Date.now();
  });

  return {
    child,
    output: () => output,
    exitedAt: () => exitedAt,
  };
}

export async function isPortListening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    const finish = (listening: boolean) => {
      socket.destroy();
      resolve(listening);
    };

    socket.setTimeout(250);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

export async function stopApiProcess(
  processHandle: ApiProcess | undefined,
): Promise<void> {
  if (!processHandle) return;
  const { child } = processHandle;
  if (child.exitCode !== null || child.signalCode !== null) return;

  child.kill('SIGTERM');
  await new Promise<void>((resolve) => {
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      resolve();
    }, 2_000);
    child.once('exit', () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}

export function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
