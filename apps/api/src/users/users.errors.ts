export class EmailAlreadyTakenError extends Error {
  constructor() {
    super('User email is already taken');
    this.name = 'EmailAlreadyTakenError';
  }
}

export class InvalidUserDataError extends Error {
  constructor(field: 'email' | 'password' | 'name') {
    super(`Invalid user data: ${field}`);
    this.name = 'InvalidUserDataError';
  }
}

export class UserNotFoundError extends Error {
  constructor() {
    super('User not found');
    this.name = 'UserNotFoundError';
  }
}
