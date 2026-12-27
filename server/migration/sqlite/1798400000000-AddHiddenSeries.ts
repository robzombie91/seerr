import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddHiddenSeries1798400000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "hidden_series" (
   "userId" integer NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
   "tmdbId" integer NOT NULL,
   "title" text NOT NULL,
   "year" text,
   PRIMARY KEY ("userId","tmdbId")
 )`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "hidden_series"');
  }
}
