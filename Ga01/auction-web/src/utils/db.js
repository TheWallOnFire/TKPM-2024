import knex from 'knex';
export default knex({
  client: 'pg',
  connection: {
    host: 'aws-1-ap-southeast-1.pooler.supabase.com',
    port: 6543,
    user: 'postgres.rcgkavdtwhwizrcrjjcn',
    password: 'Dangkhoa280305',
    database: 'postgres'
  },
  pool: { min: 0, max: 7 }
});