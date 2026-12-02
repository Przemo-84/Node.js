module.exports = {
  apps : [
      {
        name: "Account_Server",
        script: "./main.js",
        node_args : "--inspect=0.0.0.0:9229",
        watch: true,
        env: {
            'host' : '',               //   Postgres ip address[s] or domain name[s]
            'port' : 5432,                          //   Postgres server port[s]
            'database' : '',              //   Name of database to connect to
            'postgres_username' : '',        //  Username of database user
            'password' : '',           //  Password of database user
            'email_password' : '',     //  Password of database user

            'server_port' : 56565,
        }
      }
  ]
}