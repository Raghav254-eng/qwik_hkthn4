This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Database setup

Run these SQL files in your **Supabase SQL Editor** in this exact order:

1. [supabase/schema.sql](supabase/schema.sql) — base `shops` and `tickets` tables, RLS policies, and `join_queue` / `call_next` functions
2. [supabase/migrations/002_priority.sql](supabase/migrations/002_priority.sql) — priority tickets (`is_priority` + updated `call_next`)
3. [supabase/migrations/003_no_show.sql](supabase/migrations/003_no_show.sql) — no-show tracking (`skipped_reason`)
4. [supabase/migrations/004_share.sql](supabase/migrations/004_share.sql) — read-only share links (`share_token`)
5. [supabase/migrations/005_feedback.sql](supabase/migrations/005_feedback.sql) — one-tap visit ratings (`rating`)

## Demo Data

To populate your queue with 5 sample waiting customers (`Priya`, `Arun`, `Meena`, `Karthik`, `Divya`) before a live demo:

1. Open [supabase/demo.sql](supabase/demo.sql) and replace `'your-shop-slug'` with your shop's slug (from `/dashboard`).
2. Paste the script into the **Supabase SQL Editor** and click **Run**.
3. Refresh `/dashboard` to see the 5 waiting tickets.

To clear all tickets for that shop afterward, run this in the **Supabase SQL Editor** (with your shop's slug):

```sql
delete from public.tickets
where shop_id = (select id from public.shops where slug = 'your-shop-slug');
```
