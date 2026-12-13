#!/usr/bin/env node
// Starts a command in the background, in its own session (it keeps running when the shell that started it ends),
// with its output in a log file and its pid in a file. Prints the pid.
//   node tools/detach.mjs <log> <pidfile> <command> [args...]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const [log, pidfile, cmd, ...args] = process.argv.slice(2);
if (!cmd) { console.error('usage: node tools/detach.mjs <log> <pidfile> <command> [args...]'); process.exit(2); }
fs.mkdirSync(path.dirname(path.resolve(ROOT, log)), { recursive: true });
const fd = fs.openSync(path.resolve(ROOT, log), 'a');
fs.writeSync(fd, `\n=== ${new Date().toISOString()}  ${[cmd, ...args].join(' ')}\n`);
const child = spawn(cmd, args, { cwd: ROOT, detached: true, stdio: ['ignore', fd, fd] });
fs.writeFileSync(path.resolve(ROOT, pidfile), String(child.pid) + '\n');
child.unref();
console.log(child.pid);