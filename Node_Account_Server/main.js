const login = require('./login/login.js');
const routeFunctions = require('./routeFunctions.js');

const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cookiesParser = require('cookie-parser');
const sql = require('./sql.js');
const process = require('node:process');
// const cors = require('cors')


console.log('Node Account Server is starting......');

logFilePath = path.join('./',"sql_connect_log.txt");

date = new Date();

const objectLog = {
        'Date' : date.toDateString(),
        'Time' : date.toLocaleTimeString("it-IT"),
        'Status' : "Node Account Server connect to Postgres"
    }

fs.appendFileSync(logFilePath, JSON.stringify(objectLog, null, '\t') + "\r\n", 'utf8', (err)=>{console.log(err);});



async function onTerminate(code)
{
    console.log("exit code: ", code);
    await sql.sql.end();

    logFilePath = path.join('./',"sql_connect_log.txt");

    signinFilePath = path.join('./', process.env.signin_users_file_name);
    signupFilePath = path.join('./', process.env.signup_users_file_name);

    fs.writeFileSync(signinFilePath,JSON.stringify({"signin_users":login.logged_users}, null, 2),"utf8",(err)=>{if(err) console.log(err)});
    fs.writeFileSync(signupFilePath,JSON.stringify({"signup_users":login.signup_users},null, 2),"utf8",(err)=>{if(err) console.log(err)});

    date = new Date();

    const objectLog = {
        'Date' : date.toDateString(),
        'Time' : date.toLocaleTimeString("it-IT"),
        'Status' : "Node Account Server disconnect from Postgres"
    }

    fs.appendFileSync(logFilePath, JSON.stringify(objectLog, null, '\t') + "\r\n", 'utf8', (err)=>{console.log(err);});



    process.exit(0);
}

process.on('SIGINT', onTerminate);

process.on('SIGTERM', onTerminate);

signinFilePath = path.join('./', process.env.signin_users_file_name);
signupFilePath = path.join('./', process.env.signup_users_file_name);

fs.readFile(signinFilePath,"utf8",(err, buff)=>{
    if(!err)
    {
        try
        {
            const jsonObj = JSON.parse(buff)
            if(jsonObj != null)
            {
                const newData = new Date();

                jsonObj.signin_users.forEach((user)=>{

                const timeElipsed = routeFunctions.checkDates(new Date(user.lastRequest) , newData);

                    if(timeElipsed < routeFunctions.lastRequestTime)
                        login.logged_users.push({
                            user_id: user.user_id, 
                            s_key: user.s_key,
                            api_ext_key: user.api_ext_key,
                            userName: user.userName,
                            ip: user.ip,
                            lastRequest: new Date(user.lastRequest),
                            secChUa: user.secChUa,
                            userAgent: user.userAgent
                    });
                })
            }

        }
        catch(err)
        {
            console.log(err);
        }
    }
});

fs.readFile(signupFilePath,"utf8",(err, buff)=>{
    if(!err)
    {
        try
        {
            const jsonObj = JSON.parse(buff)
            if(jsonObj != null)
            {
                const newData = new Date();

                jsonObj.signup_users.forEach((user)=>{
                
                    const timeElipsed = routeFunctions.checkDates(new Date(user.createdTime) , newData);

                    if(timeElipsed < routeFunctions.lastRequestTime)
                        login.signup_users.push({
                            s_key: user.s_key,
                            login: user.login,
                            password: user.password,
                            password_salt: user.password_salt,
                            name: user.name,
                            surname: user.surname,
                            ip: user.ip,
                            createdTime: new Date(user.createdTime)
                    });
                })
            }

        }
        catch(err)
        {
            console.log(err);
        }
    }
});


const app = express();

// app.use(
//     cors({
//       origin: true,
//       credentials: true,
//     })
//   );
  
app.use(cookiesParser());
// app.use(express.json()); 


const Server = http.createServer(app);

Server.listen(Number(process.env.server_port), process.env.local_host, ()=>{
    console.log(`\x1b[32mNode Account Server is listening at protocol http and  port ${process.env.server_port}\x1b[0m`);
    routeFunctions.intervaSignuplHandle = setInterval(routeFunctions.clearSignupUsers, 3600000);
    routeFunctions.intervaSigninlHandle = setInterval(routeFunctions.clearSigninUsers, 1380000);

}); 


app.get('/',(req,res)=>{
    res.redirect(process.env.frontend_url);
});

app.get('/checkUserSessionCookies',(req,res)=>{
    
    routeFunctions.checkUserSessionCookies(req,res);
});



app.get('/getUserPanel',(req,res)=>{
    routeFunctions.getUserPanel(req,res);
});


app.post('/login',(req,res)=>{
    login.login(req, res);
});


app.options('*',(req,res)=>{

    let origin = '*';

    if(req.originalUrl == '/changeUserData' || req.originalUrl == '/delete_user')
    {
        origin = process.env.panel_url;
        res.setHeader('Access-Control-Allow-Credentials', true);
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    else
        res.setHeader('Access-Control-Allow-Headers', '*');

    res.writeHead(200,{
        'Access-Control-Allow-Origin' : origin,
        'Access-Control-Allow-Methods' : '*',
    });

    res.end();
  
});



app.get('/logout_user',(req,res)=>{
    routeFunctions.logout_user(req, res);
});



app.get('/session',(req,res)=>{
    routeFunctions.setCookieAndRedirect(req,res);
})


app.post('/signup_user',(req,res)=>{
    login.signup(req, res);
})


app.get('/verifyAccount',(req,res)=>{
    routeFunctions.createNewUser(req,res);
})


app.post('/delete_user',(req,res)=>{
    routeFunctions.delete_user(req,res);
})


app.get('/checkUserLogin', (req,res)=>{
    routeFunctions.checkUserLogin(req,res);
})
