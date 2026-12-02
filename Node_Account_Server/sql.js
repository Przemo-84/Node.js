const postgres = require('postgres');


const sql = postgres({
    host                 : process.env.host,                    // Postgres ip address[s] or domain name[s]
    port                 : process.env.port,                    // Postgres server port[s]
    database             : process.env.database,                // Name of database to connect to
    username             : process.env.postgres_username,       // Username of database user
    password             : process.env.password,                // Password of database user
    max:              30,    // maks. połączeń w puli
    connection_timeout: 15,  // w sekundach
    idle_timeout:       30,  // w sekundach
    allowExitOnIdle:  true
  });

module.exports = {
    sql
}