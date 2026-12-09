/**
 * Standalone CLI processor for cPanel Cron Jobs on Namecheap Stellar Plus.
 *
 * Example cPanel Cron command (runs every 10 minutes):
 *   /home/CPANEL_USER/nodevenv/portfolio-api/20/bin/node /home/CPANEL_USER/portfolio-api/dist/scripts/processNewsletterQueue.js >> /home/CPANEL_USER/logs/newsletter-cron.log 2>&1
 */
import '../config/env';
import { prisma } from '../config/database';
import { processNewsletterQueue } from '../services/newsletterService';

async function run() {
  const started = new Date().toISOString();
  try {
    const result = await processNewsletterQueue();
    console.log(
      JSON.stringify({
        timestamp: started,
        event: 'newsletter_queue_processed',
        ...result,
      })
    );
  } catch (err) {
    console.error(
      JSON.stringify({
        timestamp: started,
        event: 'newsletter_queue_error',
        error: err instanceof Error ? err.message : String(err),
      })
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

run();
