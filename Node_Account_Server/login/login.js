const base = require('../postgres_DB.js');
const config = require('../config.js');
const cryptoHash = require('../cryptoHash.js');
const respError = require('../errorMesseges/respError.js');
const crypto = require('crypto');
const mailValidator = require('email-validator');
const uuid4 = require('uuid4');
const keygen = require("keygenerator");
const fs=require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

let i;

var logged_users = [];          // array for all logged users. Retain a user id and key session and last acction datatime 

var signup_users = [];          // array for all signin users intended for wating for verification by link in email massage.  




/*

-------------------------Function intentend for logon a single user to hia account


*/



function login(req,res){

    let userName = "";
    let password = "";
    let buffer = "";
    let uid = {};


    req.on('data',async (data)=>{

        buffer += data;
    });

    req.on('end',async ()=>{

            const userAgent = req.headers['user-agent'] || "";

            const secChUa = req.headers['sec-ch-ua'] || "";

            const message = buffer.toString();
            
            let indeks = message.search("User");

            if(indeks > 0 && indeks + 9 < message.length)
            {
                for(i=indeks+9; message.charAt(i)!='\r';i++)            // Get user name from FormData
                {
                    userName += message.charAt(i);

                    if(i >= message.length)
                        break;
                
                }
            }

            indeks = message.search("Password");

            if(indeks > 0 && indeks + 13 < message.length)
            {

                for(i=indeks+13; message.charAt(i)!='\r';i++)           // Get user password from FormData
                {
                    password += message.charAt(i);

                    if(i >= message.length)
                        break;
                
                }

            }

            let validationUserData = true;

            if(typeof(userName) != 'string')
                validationUserData = false;
            if(typeof(password) != 'string')
                validationUserData = false;

            if(userName == "")
                validationUserData = false;
            if(password == "")
                validationUserData = false;



            if(validationUserData)                        // Password check
            {

                if(mailValidator.validate(userName))                // Eamil validation
                {
                 
                    const result = await base.queryUserByName(userName, 'select');

                    if(result && result.count >= 1)
                    {
                        if(cryptoHash.veryfiPassoword(result[0].password_salt, password, result[0].password))
                        {
                            // console.log("Login execute....");
                            const RemoteIp = req.headers['x-forwarded-for'] || res.socket.remoteAddress
                            // console.log("IP:" + RemoteIp);


                            for(let index=0; index < logged_users.length; index++)  // clear this user from logged account 1 array
                            {
                        
                                if(logged_users[index].ip === RemoteIp && logged_users[index].user_id === result[0].user_id && logged_users[index].userAgent == userAgent && logged_users[index].secChUa == secChUa)
                                {
                                    logged_users.splice(index,1);
                                    index--;
                                }
                        
                            }

                            let api_ext_key = keygen._(         //api key for other module or modules
                            {
                                chars: true,
                                sticks: true,
                                numbers: true,
                                specials: false,
                                length: 64,
                                forceUppercase: false,
                                forceLowercase: false,
                                exclude:['=', '?', '&', '/', '\\']
                            });

                            uid = {uid : uuid4(), api_ext_key};
                            const date = new Date();

                            
                            logged_users.push({
                                user_id : result[0].user_id, 
                                s_key : uid['uid'],
                                api_ext_key,
                                userName,
                                ip : RemoteIp,
                                lastRequest : date,
                                secChUa,
                                userAgent
                            });

                            res.writeHead(200, 'OK', {'conten-type' : 'application/json',
                            'Access-Control-Allow-Origin' : process.env.frontend_url,
                            'Access-Control-Allow-Credentials' : true,
                    
                            }); 

                            // res.json({"Resp" : "LOGIN"});
                            res.end(JSON.stringify(uid));
                            // res.end();
                            // return;                          

                        }
                        else
                            respError.sendRespError(res,400,respError.respErrors['badParamValue'], "badParamValue",{'Access-Control-Allow-Origin' : process.env.frontend_url}); 
                        
                    }
                    else
                    {   
                        if(result == null)
                            respError.sendRespError(res,500,respError.serverErrors['loginServerError'], "loginServerError",{'Access-Control-Allow-Origin' : process.env.frontend_url}); 
                        else
                            respError.sendRespError(res,400,respError.respErrors['badParamValue'], "badParamValue",{'Access-Control-Allow-Origin' : process.env.frontend_url}); 
                    }
                }
                else
                    respError.sendRespError(res,400,respError.respErrors['badParamValue'], "badParamValue",{'Access-Control-Allow-Origin' : process.env.frontend_url});       

            }
            else
                respError.sendRespError(res,400,respError.respErrors['badParamValue'], "badParamValue",{'Access-Control-Allow-Origin' : process.env.frontend_url}); 

        }

    )
};


/*

-------------------------Function intentend for add new user


*/


function signup(req, res)
{

    // console.log("Signup execute....")
    let userData = "";
    let buffer=[];

    req.on('data', (chunk)=>{
        buffer += chunk;
    });
    
    req.on('end', async ()=>{

        try
        {
            userData = JSON.parse(buffer);
        }
        catch(err)
        {
            // console.log("Json stringify error in Signup :",err);
            config.addlog_error("signup", "Json stringify error in Signup : 360");
            respError.sendRespError(res,400,respError.respErrors['jsonStringify'], "jsonStringify",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
            return;
            
        }

        if(!userData.hasOwnProperty('accept_language'))
        {
            config.addlog_error("signup", "Json stringify error in Signup : 374");
            respError.sendRespError(res,400,respError.respErrors['jsonStringify'], "jsonStringify",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
            return;
        }


        if(typeof(userData['password']) != 'string')
        {
            respError.sendRespError(res,400, respError.respErrors['badParamValue'], "badParamValue",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
            return;
            
        }

        if(typeof(userData['name']) != 'string')
        {
            respError.sendRespError(res,400,respError.respErrors['badParamValue'], "badParamValue",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
            return;        
        }

        if(typeof(userData['surname']) != 'string')
        {
            respError.sendRespError(res,400,respError.respErrors['badParamValue'], "badParamValue",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
            return;        
        }

        const name_exp = new RegExp(config.name_exp);
        const password_exp = new RegExp(config.password_exp);

        if(!name_exp.test(userData['name']))
        {
            respError.sendRespError(res,400,respError.signupErrors['badNameValue'], "badNameValue",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
            return;        
        }

        if(!name_exp.test(userData['surname']))
        {
            respError.sendRespError(res,400,respError.signupErrors['badSurnameValue'], "badSurnameValue",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
            return;        
        }

        if(!password_exp.test(userData['password']))
        {
            respError.sendRespError(res,400,respError.signupErrors['badPasswordValue'], "badPasswordValue",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
            return;        
        }

        if(mailValidator.validate(userData.email))                //Email validation
        {

            const result = await base.queryUserByName(userData.email, 'select');

            if(result && result.count == 1) // user exist in base and can't signup again 
            {

                const resp = {response : 'EXIST'};

                res.writeHead(200,{'conten-type' : 'application/json',
                    'Access-Control-Allow-Origin' : '*',
                
                    });
            
                res.end(JSON.stringify(resp));

                return;
            }

            let currentUser = -1;

            if(signup_users.length > 0)  // check if user is signup array
            {
               
                currentUser = signup_users.findIndex((User)=>{
                    return User.login.toLowerCase() === userData.email.toLowerCase()})
            }

            const date = new Date();
            const uid = uuid4();

            const password_salt = crypto.randomBytes(16).toString('hex')

            const hashPass = cryptoHash.hashPassoword(password_salt, userData.password);

            if(currentUser != -1)  // if user found in signup array
            {

                signup_users[currentUser].s_key = uid;
                signup_users[currentUser].createdTime = date;
                signup_users[currentUser].password = hashPass;
                signup_users[currentUser].password_salt = password_salt

            }
            else        // if user not found in signup array
            {
                signup_users.push({
                    s_key : uid,
                    login : userData.email,
                    password : hashPass,
                    password_salt,
                    name : userData.name,
                    surname : userData.surname,
                    ip : res.socket.remoteAddress,
                    createdTime : date,
                });
            }

            let acc_lang = userData['accept_language'];

            let contnetFile = 'pl.json';

            if(config.textContnents.hasOwnProperty(acc_lang)) // if acc_lang header and contentFile array have this language 
                contnetFile = config.textContnents[acc_lang]; 
            
            let jsonContentFile = path.join("textContents", "veryfiMail", contnetFile); // get e-mail message by language from contentfile

        
            fs.readFile(jsonContentFile, 'utf-8',(err,veryfiMail_buffer)=>{
                if(err)
                {
                    config.addlog_error("signup", `Read file error : ${jsonContentFile} : 485`);
                    respError.sendRespError(res,500,respError.serverErrors['fileReadError'], "fileReadError",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
                    return;
                }
                else
                {

                    let veryfiMail = {};

                    veryfiMail = JSON.parse(veryfiMail_buffer);

                    var transporter = nodemailer.createTransport({
                        host: process.env.email_host,
                        secure: false,
                        port: 587,
                        tls: {
                            rejectUnauthorized: false,
                            // minVersion: "TLSv1.2"
                        },
                        auth: {
                        user: process.env.email_user,
                        pass: process.env.email_pass
                        }
                    });
                        

                    fs.readFile("./htmlMesseges/veryfiMail.html","utf8",(err,buffer)=>{

                        if(err)
                        {

                            config.addlog_error("signup", `Read file error : ${jsonContentFile} : 485`);
                            respError.sendRespError(res,500,respError.serverErrors['fileReadError'], "fileReadError",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
                            return;
                        }
                        else
                        {
                            buffer = buffer.replace('[title_1]', veryfiMail.title_1);
                            buffer = buffer.replace('[description_1]', veryfiMail.description_1);
                            buffer = buffer.replace('[commit_button]', veryfiMail.commit_button);
                            buffer = buffer.replace('[description_2]', veryfiMail.description_2);
                            buffer = buffer.replace('[title_2]', veryfiMail.title_2);
                            buffer = buffer.replace('[description_3]', veryfiMail.description_3);

                            buffer=buffer.replace('workin7.com',`${process.env.server_url}/VerifyAccount?uid=${uid}&accept_language=${veryfiMail.accept_language}`);
                            buffer = buffer.replace("[name]",userData.name);
                            buffer = buffer.replace("[adres e-mail]",userData.email);
            
                            var mailOptions = {
                                from: process.env.email_address,
                                to: userData.email,
                                subject: veryfiMail.email_topic,
                                html: buffer
                            };
                            
                            transporter.sendMail(mailOptions, function(error, info){
                                if (error) {
                                    console.log(error);
                                    config.addlog_error("signup", "send mail error : 520");
                                } 
                                // else {
                                //     console.log('Email sent: ' + info.response);
                                // }
                            });

                            const resp = {response : 'MAIL'};

                            res.writeHead(200,{'conten-type' : 'application/json',
                                'Access-Control-Allow-Origin' : '*',
                            
                                });
                        
                            res.end(JSON.stringify(resp));

                            return;
                        }
                    });
                }
            });
        }
        else
        {
            respError.sendRespError(res,400,respError.signupErrors['badEmailValue'], "badEmailValue",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true});
            return;  

        }

    })

}


module.exports = {
    login,
    signup,
    logged_users,
    signup_users
}