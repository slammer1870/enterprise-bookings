import * as migration_20260120_200610 from './20260120_200610';
import * as migration_20261214_000001_password_reset_requested_at from './20261214_000001_password_reset_requested_at';

export const migrations = [
  {
    up: migration_20260120_200610.up,
    down: migration_20260120_200610.down,
    name: '20260120_200610'
  },
  {
    up: migration_20261214_000001_password_reset_requested_at.up,
    down: migration_20261214_000001_password_reset_requested_at.down,
    name: '20261214_000001_password_reset_requested_at',
  },
];
