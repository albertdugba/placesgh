import { type SQL, sql } from 'drizzle-orm';

export const isoTime = (utcTime: SQL) => sql`to_char(${utcTime}, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;
