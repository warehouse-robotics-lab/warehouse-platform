import type { WarehouseMap } from '../../src/warehouses/warehouse-validation';

export const warehouseMapCases: Array<[string, WarehouseMap]> = [
  ['an empty object', {}],
  ['an empty array', []],
  [
    'a nested object',
    { layers: [{ id: 'floor', visible: true }], empty: null },
  ],
  ['a mixed array', [1, 'preview', false, null, { cells: [] }]],
  ['a string', 'preview'],
  ['an empty string', ''],
  ['a number', 42.5],
  ['zero', 0],
  ['true', true],
  ['false', false],
  ['JSON null', null],
  ['untrimmed strings with NUL', { 'key\u0000': '  preview\u0000  ' }],
  [
    'arbitrary reserved field names',
    { ownerUuid: 'map-data', name: 7, uuid: [] },
  ],
];
