/**
 * Secure Argon2id admin password hash generator.
 * Usage (from repository root):
 *   npm run admin:hash-password
 *
 * Prompts for a password (hidden/masked) and prints the Argon2id hash to paste
 * into server/.env as ADMIN_PASSWORD_HASH. Never writes secrets to Git.
 */

import readline from 'node:readline';
import argon2 from 'argon2';

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    const onData = (char) => {
      const str = char.toString('utf8');
      if (str === '\r' || str === '\n' || str === '\u0004') {
        process.stdin.off('data', onData);
      } else {
        readline.clearLine(process.stdout, 0);
        readline.cursorTo(process.stdout, 0);
        process.stdout.write(`${question}${'*'.repeat(rl.line.length)}`);
      }
    };

    process.stdin.on('data', onData);
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main() {
  const password = await promptHidden('Enter new admin password (min 12 chars recommended): ');
  if (!password || password.length < 8) {
    console.error('Error: Password must be at least 8 characters long.');
    process.exit(1);
  }

  const confirm = await promptHidden('Confirm admin password: ');
  if (password !== confirm) {
    console.error('Error: Passwords do not match.');
    process.exit(1);
  }

  const hash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });

  console.log('\nAdd the following line to server/.env (keep single quotes so $ is not expanded):');
  console.log(`ADMIN_PASSWORD_HASH='${hash}'\n`);
}

main().catch((err) => {
  console.error('Failed to generate password hash:', err);
  process.exit(1);
});
