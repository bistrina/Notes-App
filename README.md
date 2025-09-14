# Multi-Tenant SaaS Notes Application

## Multi-Tenancy Approach

This application uses a shared schema approach with a `tenantId` column in the in-memory data structures for users and notes. All API operations filter data by the authenticated user's `tenantId` to ensure strict isolation between tenants. Data from one tenant is never accessible to users from another tenant.

## Deployment Steps

1. Install dependencies: `npm install`

2. For local development, you can run `node api/index.js`, but since it's designed for serverless, it's better to use Vercel CLI for testing: `vercel dev`

3. Deploy to Vercel: `vercel --prod`

The Express app is wrapped with `serverless-http` to make it compatible with Vercel's serverless functions. The `vercel.json` configures the build and routing to handle both API requests and static file serving from the `/public` directory.

## Additional Information

- Predefined tenants: Acme (slug: acme) and Globex (slug: globex)
- Test accounts: admin@acme.test, user@acme.test, admin@globex.test, user@globex.test (all with password: password)
- Frontend pages are served directly from /public and use vanilla JS with Tailwind CSS for styling and animations.