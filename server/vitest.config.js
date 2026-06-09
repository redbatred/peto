"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.testDatabaseUrl = testDatabaseUrl;
require("dotenv/config");
const path_1 = __importDefault(require("path"));
const config_1 = require("vitest/config");
/** Run tests against an isolated `peto_test` Postgres schema. */
function testDatabaseUrl() {
    const base = process.env.DATABASE_URL ?? 'postgresql://peto:peto@127.0.0.1:5433/peto?schema=public';
    return base.includes('schema=')
        ? base.replace(/schema=[^&]+/, 'schema=peto_test')
        : base + (base.includes('?') ? '&' : '?') + 'schema=peto_test';
}
exports.default = (0, config_1.defineConfig)({
    resolve: {
        alias: { '@': path_1.default.resolve(__dirname, 'src') },
    },
    test: {
        environment: 'node',
        globalSetup: ['./src/test/globalSetup.ts'],
        setupFiles: ['./src/test/setup.ts'],
        env: {
            NODE_ENV: 'test',
            DATABASE_URL: testDatabaseUrl(),
        },
        // Tests share one database, so run files serially to avoid cross-talk.
        fileParallelism: false,
        hookTimeout: 30_000,
        testTimeout: 20_000,
    },
});
