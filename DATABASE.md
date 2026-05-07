# Database Configuration

This project uses Prisma ORM with PostgreSQL for persistent data storage.

## Setup Instructions

### 1. Create a New PostgreSQL Database

Choose one of these options:

#### Option A: Free Vercel Postgres (Recommended for Vercel deployment)
```bash
# Create a free Postgres database connected to Vercel
npm i @vercel/postgres
```

Then get your connection string from Vercel Dashboard.

#### Option B: Free Prisma Postgres 
```bash
# Creates a free database in the cloud
npx create-db
```

This automatically updates your `.env` file with the connection string.

#### Option C: Local PostgreSQL
- Install PostgreSQL locally
- Create a new database
- Use connection string format: `postgresql://user:password@localhost:5432/flashcode`

#### Option D: MongoDB Atlas (Alternative)
- Create free account at mongodb.com/atlas
- Create a cluster
- Use Prisma MongoDB provider instead of PostgreSQL

### 2. Set DATABASE_URL in .env

```env
DATABASE_URL="your-database-connection-string-here"
```

### 3. Run Database Migrations

```bash
# Create tables in the database
npx prisma migrate dev --name init

# Or push schema without creating migrations
npx prisma db push
```

### 4. (Optional) Seed Database with Flashcards

```bash
npm run seed
```

This populates the database with initial flashcards.

## Database Schema

The database includes these models:

- **FlashCard**: Questions, answers, categories, difficulty levels
- **GameRoom**: Multiplayer game sessions with player tracking
- **Player**: Players in games with scores
- **User**: Future user authentication and stats (optional)
- **GameSession**: Historical game records

## View Database

```bash
# Open Prisma Studio (GUI for database management)
npx prisma studio
```

This opens `http://localhost:5555` with a visual database explorer.

## Environment Variables

- `DATABASE_URL`: PostgreSQL connection string (required)
- `NODE_ENV`: Set to "production" for production deployments

## Migration Commands

```bash
# Create a new migration
npx prisma migrate dev --name <migration_name>

# Apply pending migrations
npx prisma migrate deploy

# View migration history
npx prisma migrate status

# Roll back a migration
npx prisma migrate resolve --rolled-back <migration_name>

# Reset database (deletes all data!)
npx prisma migrate reset
```

## Production Setup

For Vercel deployment:

1. Create Vercel Postgres database in Vercel Dashboard
2. Copy connection string to `.env.production`
3. Run migrations: `npx prisma migrate deploy`
4. Deploy to Vercel

The migrations will run automatically during deployment if configured in `build` script.

## Troubleshooting

**Error: "Can't reach database server"**
- Verify DATABASE_URL is correct in .env
- Check database is running
- Test connection: `npx prisma db execute --stdin < <(echo "SELECT 1")`

**Error: "P1002: The provided DatabaseURL is invalid"**
- Copy the exact connection string from your database provider
- Remove any extra whitespace
- Verify credentials are correct

**Migrations not running**
- Ensure `.env` is in project root
- Run `npx prisma migrate resolve --skipped <migration_name>` to mark as skipped
- Or delete `.prisma/migrations` folder and restart

## Next Steps

1. Set DATABASE_URL in `.env`
2. Run `npx prisma migrate dev --name init`
3. Run the application and test room creation
4. Use `npx prisma studio` to view saved data
