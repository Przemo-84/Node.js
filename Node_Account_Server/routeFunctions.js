const login = require('./login/login.js');
const base = require('./postgres_DB.js');
const config = require('./config.js');
const respError = require('./errorMesseges/respError.js');

const fs = require('fs');
const cookiesParse = require('cookie-parse');
const uuid4 = require('uuid4');
const path = require('path');
const nodemailer = require('nodemailer');

const veryfyAccountLinkTime = 3600 //  1 hour;
const lastRequestTime = 3600; // 1 hour

var intervaSignuplHandle;
var intervaSigninlHandle;

/*

-------------------------Function check dates and return differents in miliseconds


*/


function checkDates(priorDate, laterDate)
{

    const diff = (laterDate.getTime() - priorDate.getTime()) / 1000;

    return diff;

}


/*

-------------------------Function clear Signup Users array from out time enities


*/

function clearSignupUsers()
{
    const date = new Date();

    // console.log("clearSignupUsers Execute........");

    for(let index=0; index < login.signup_users.length; index++)
    {

        const diff = checkDates(login.signup_users[index].createdTime , date);

        if(diff > veryfyAccountLinkTime)
        {
            // console.log(`Cleaning array execute................: ${login.signup_users[index].login} `);
            login.signup_users.splice(index,1);
            index--;
        
        }

    }

}

/*

-------------------------Function clear Signed users array from out time enities


*/

function clearSigninUsers()
{
    const date = new Date();


    // console.log("clearSigninUsers Execute........");

    for(let index=0; index < login.logged_users.length; index++)
    {

        const diff = checkDates(login.logged_users[index].lastRequest , date);

        if(diff > lastRequestTime)
        {
            // console.log(`Cleaning array execute................: ${login.logged_users[index].userName} `);
            login.logged_users.splice(index,1);
            index--;
        
        }

    }

}




/*

-------------------------Function send cookie sesion key to client


*/

function setCookieAndRedirect(req,res)
{
    let redirectUrl = "";
    let user = "";

    let location = process.env.panel_url;

    const paramStr = req.url.slice(9,req.url.length);
    // const paramStr = req.query;
    const urlParams = new URLSearchParams(paramStr);

    if(urlParams.has('uid'))
    {
        const sessionUID = urlParams.get('uid');

        if(typeof(sessionUID) != 'string')
        {
            respError.sendRespError(res, 400, respError.respErrors['badParamValue'], "badParamValue",{'Access-Control-Allow-Origin' : process.env.frontend_url, 'Access-Control-Allow-Credentials' : true})
            return;
        }

        let signinIndex = -1;

        signinIndex = login.logged_users.findIndex((sUser)=>{
            return sUser.s_key === sessionUID;
        });
    
        if(signinIndex >= 0)
            res.setHeader('Set-Cookie',[`L_Key=${urlParams.get('uid')}; HttpOnly; Max-Age=2592000`]);
        else
            location = process.env.frontend_url
    
    }
    else
        location = process.env.frontend_url
  

     res.writeHead(302,{
        'Access-Control-Allow-Origin' : process.env.frontend_url,
        'Access-Control-Allow-Credentials' : true,
        'Location' : location
    });

    res.end();
}


/*

-------------------------Function create new usef after veryfication process


*/

function createNewUser(req,res)
{
    const paramStr = req.url.slice(15,req.url.length);
    const urlParams = new URLSearchParams(paramStr);

    if(urlParams.has('uid') && urlParams.has('accept_language'))
    {
        let contnetFile = 'pl.jason';

        let acc_lang = urlParams.get('accept_language');

        if(config.textContnents.hasOwnProperty(acc_lang))
            contnetFile = config.textContnents[acc_lang];

        let jsonContentFile = path.join("textContents", "commitMail", contnetFile);
    
        fs.readFile(jsonContentFile, 'utf-8',(err,commitMail_buffer)=>{
            if(err)
            {
                config.addlog_error("createNewUser", `Read file error : ${jsonContentFile}`, 212);
                respError.sendErrorServerResponse(res, "Internal server error 500<br/><br/>Sorry, but internal server error occured. We now know about this mistake, and are working to fix it");
                return;
            }
            else
            {
                let commitMail_object = JSON.parse(commitMail_buffer);

                let signinIndex = -1;

                signinIndex = login.signup_users.findIndex((sUser)=>{
                    return sUser.s_key === urlParams.get('uid');
                });
            
                if(signinIndex >= 0)
                {
                    const date = new Date();

                    const timeElipsed = checkDates(login.signup_users[signinIndex].createdTime, date);

                    if(timeElipsed > veryfyAccountLinkTime)
                    {
                        login.signup_users.splice(signinIndex,1);

                        fs.readFile("./htmlMesseges/veryfiMailError.html","utf8",(err,veryfiMailError_buffer)=>{
                            if(err)
                            {
                                config.addlog_error("createNewUser", "veryfiMailError.html read file error line : 221");
                                 
                                respError.sendErrorServerResponse(res, "Internal server error 500<br/><br/>Sorry, but internal server error occured. We now know about this mistake, and are working to fix it");
                                return;
            
                            }
                            else
                            {
                                veryfiMailError_buffer = veryfiMailError_buffer.replace("[title_1]", commitMail_object.veryfiMailError.title_1);
                                veryfiMailError_buffer = veryfiMailError_buffer.replace("[description_1]", commitMail_object.veryfiMailError.description_1);

                                res.writeHead(200,{'Content-Type' : 'text/html',
                                    'Access-Control-Allow-Origin' : '*',
                                    });
                    
                                    res.end(veryfiMailError_buffer);
                            }
                        });

                        return;
                    }

                    const signupUser = login.signup_users.splice(signinIndex,1);

                    if(!signupUser)
                    {
                        fs.readFile("./htmlMesseges/veryfiMailError.html","utf8",(err,veryfiMailError_buffer)=>{
                            if(err)
                            {
                                config.addlog_error("createNewUser", "veryfiMailError.html read file error : line 247");

                                 res.writeHead(200,{'Content-Type' : 'text/html',
                                    'Access-Control-Allow-Origin' : '*',
                                    });
                                buffer = `<h3>${commitMail_object.veryfiMailError.description_1}</h3>`;
                                res.end(buffer);
            
                            }
                            else
                            {
                                veryfiMailError_buffer = veryfiMailError_buffer.replace("[title_1]", commitMail_object.veryfiMailError.title_1);
                                veryfiMailError_buffer = veryfiMailError_buffer.replace("[description_1]", commitMail_object.veryfiMailError.description_1);

                                res.writeHead(200,{'Content-Type' : 'text/html',
                                    'Access-Control-Allow-Origin' : '*',
                                    });
                    
                                    res.end(veryfiMailError_buffer);
                            }
                        });
                        
                        return;

                    }

                    const uuid = uuid4();

                    fs.mkdir(path.join(__dirname, process.env.user_dir, uuid, ),(err)=>{
                        if(err)
                        {
                            config.addlog_error("createNewUser", 'mkdir function error : line 275');
                            respError.sendErrorServerResponse(res, "Internal server error 500<br/><br/>Sorry, but internal server error occured. We now know about this mistake, and are working to fix it");
                            return;
                        }
                        else
                        {
                            fs.readFile(path.join(__dirname, process.env.user_dir, 'config.json'), 'utf8' ,async (err, buff)=>{
                                
                                if(err)
                                {
                                    config.addlog_error("createNewUser", 'readFile function error, file : config.json : line 285');

                                    fs.rm(path.join(__dirname, process.env.user_dir, uuid), { recursive: true, force: true }, err => {
                                        if (err) {
                                            config.addlog_error("createNewUser", 'delete directory error');
                                        }
                                        
                                    });

                                    respError.sendErrorServerResponse(res, "Internal server error 500<br/><br/>Sorry, but internal server error occured. We now know about this mistake, and are working to fix it");

                                    return;
                                }
                                else
                                {     
                                    const jsonOb = JSON.parse(buff);

                                    let is_double = false;

                                    let resp_update = await base.queryUserByName(signupUser[0].login, 'set');

                                    if(resp_update && resp_update.count == 1) is_double = true; 
                                
                                    if(jsonOb)
                                    { 
                                        jsonOb['email'] =  signupUser[0].login;
                                        jsonOb['name'] =  signupUser[0].name;
                                        jsonOb['surname'] =  signupUser[0].surname;
                                        jsonOb.config['double_panel'] =  is_double;
                                        jsonOb.config['user'] =  urlParams.get('user');


                                        const buffer = JSON.stringify(jsonOb,null,'\t');   
                                    
                                        fs.writeFile(path.join(__dirname, process.env.user_dir, uuid, 'config.json'),buffer, 'utf8', async (err)=>{
                                
                                            if(err)
                                            {
                                                config.addlog_error("createNewUser", 'writeFile function error, file : config.json : line 324');

                                                fs.rm(path.join(__dirname, process.env.user_dir, uuid), { recursive: true, force: true }, err => {
                                                    if (err) {
                                                        config.addlog_error("createNewUser", 'delete directory error');
                                                    }
                                                    
                                                });
                                                
                                                respError.sendErrorServerResponse(res, "Internal server error 500<br/><br/>Sorry, but internal server error occured. We now know about this mistake, and are working to fix it");
                                                
                                                return;
                                            }
                                            else
                                            { 
                                                
                                                const resp =  await  base.createNewUser(uuid, signupUser[0].name, signupUser[0].surname, signupUser[0].login, signupUser[0].password, signupUser[0].password_salt);
                                                
                                                if(resp && resp.count == 1)
                                                {
                                                    fs.readFile("./htmlMesseges/commitMail.html","utf8",(err,commitMail_buff)=>{

                                                        if(err)
                                                        {
                                                            config.addlog_error("createNewUser", 'commitMail.html read file error : line 348');
                                        
                                                        }
                                                        else
                                                        {
                                                            commitMail_buff = commitMail_buff.replace("[title_1]",commitMail_object.commitMail.title_1);
                                                            commitMail_buff = commitMail_buff.replace("[description_1]",commitMail_object.commitMail.description_1);
                                                            commitMail_buff = commitMail_buff.replace("[email]",process.env.commit_mail);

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
                                                                                    
                                                            
                                                            var mailOptions = {
                                                                from: process.env.email_address,
                                                                to: signupUser[0].login,
                                                                subject: commitMail_object.commitMail.title_1,
                                                                html: commitMail_buff
                                                            };
                                
                                                            transporter.sendMail(mailOptions, function(error, info){
                                                                if (error) {
                                                                    config.addlog_error("createNewUser", 'send mail error : line 379');
                                                                } 
                                                            });
                                
                                                        }
                                
                                                        res.writeHead(302,{
                                                        'Access-Control-Allow-Origin' : process.env.frontend_url,
                                                        'Access-Control-Allow-Credentials' : true,
                                                        'Location' : process.env.frontend_url
                                                        });

                                                        res.end();
                                                    });
                                                }
                                                else
                                                {
                                                    fs.rm(path.join(__dirname, process.env.user_dir, uuid), { recursive: true, force: true }, err => {
                                                        if (err) {
                                                            config.addlog_error("createNewUser", 'delete directory error : line 398');
                                                        }
                                                        
                                                    });

                                                    respError.sendErrorServerResponse(res, "Internal server error 500<br/><br/>Sorry, but internal server error occured. We now know about this mistake, and are working to fix it");
                                                }

                                                return;
                                            }
                                        });
                                    }
                                    else
                                    respError.sendErrorServerResponse(res, "Internal server error 500<br/><br/>Sorry, but internal server error occured. We now know about this mistake, and are working to fix it");

                                } 
                            });     //Write index.html

                        }
                    });             //mkdir users

                }
                else
                {
                    fs.readFile("./htmlMesseges/veryfiMailError.html","utf8",(err,veryfiMailError_buffer)=>{

                        if(err)
                        {
                            config.addlog_error("createNewUser", 'veryfiMailError.html read file error : line 424');
                            buffer = `<h3>${commitMail_object.veryfiMailError.description_1}</h3>`;
                            res.end(buffer);

                        }
                        else
                        {
                            veryfiMailError_buffer = veryfiMailError_buffer.replace("[title_1]", commitMail_object.veryfiMailError.title_1);
                            veryfiMailError_buffer = veryfiMailError_buffer.replace("[description_1]", commitMail_object.veryfiMailError.description_1);

                            res.writeHead(200,{'Content-Type' : 'text/html',
                                'Access-Control-Allow-Origin' : '*',
                                });
                
                                res.end(veryfiMailError_buffer);
                        }
                    });
                    return;
                }

            }
        });

    }
    else
    respError.sendRespError(res, 400, respError.respErrors['badParamValue'], "badParamValue", {'Access-Control-Allow-Origin' : "*", 'Access-Control-Allow-Credentials' : true});

}



/*

-------------------------Function intentend for logon a single user to his account


*/

function logout_user(req,res)
{

    const cookies = req.headers['cookie'];

    if(cookies)
    {
        cookieObj = cookiesParse.parse(cookies);

        if(cookieObj.hasOwnProperty('L_Key'))
        {
            let currentUser = -1;

            currentUser = login.logged_users.findIndex((User)=>{
                return User.s_key === cookieObj.L_Key});

            if(currentUser >= 0)
            {
                login.logged_users.splice(currentUser, 1);

                res.setHeader('Set-Cookie', ['L_Key=deleted; Max-Age=0']);   
            }
        }
    }

    res.writeHead(302,{'Content-Type' : 'text/html',
        'Access-Control-Allow-Origin' : '*',
        'Access-Control-Allow-Credentials' : true,
        'Location' : process.env.frontend_url
        });

    res.end("");

}


/*

-------------------------Function intentend for logon and delete user account  


*/

async function delete_user(req,res)
{
    let user_id = '';

    const cookies = req.headers['cookie'];

    if(cookies)
    {
        cookieObj = cookiesParse.parse(cookies);

        if(cookieObj.hasOwnProperty('L_Key'))
        {
            let currentUser = -1;

            currentUser = login.logged_users.findIndex((User)=>{
                return User.s_key === cookieObj.L_Key});

            if(currentUser >=0)
            {
                const newData = new Date();

                const timeElipsed = checkDates(login.logged_users[currentUser].lastRequest, newData);

                if(timeElipsed < lastRequestTime)
                {
                    
                    const result = await base.queryUserByName(login.logged_users[currentUser].userName,"delete");
                
                    if(result)
                    {

                        fs.rm(path.join(__dirname, process.env.user_dir, login.logged_users[currentUser].user_id), {recursive: true, force: true}, (err)=>{
                            if(err)
                                config.addlog_error("delete_user", "Can't remove user dir : line 641");
                                // console.log("Can't remove user dir error:",err);

                        });
                    }

                    user_id = login.logged_users[currentUser].user_id;

                    login.logged_users.splice(currentUser, 1);

                    for(let index = 0; index < login.logged_users.length; index++)
                    {
                        if(login.logged_users[index].user_id == user_id)
                        {
                            login.logged_users.splice(index, 1);
                            index --;
                        }

                    }
                }
                else
                    login.logged_users.splice(currentUser, 1);
                

                res.setHeader('Set-Cookie', ['L_Key=deleted; Max-Age=0']);
              
                res.writeHead(200,{'Content-Type' : 'application/json',
                'Access-Control-Allow-Origin' : process.env.panel_url,
                'Access-Control-Allow-Credentials' : true
                });

                res.end("");

                return;    
            }
        }
     }

    res.writeHead(302,{'Content-Type' : 'text/html',
        'Access-Control-Allow-Origin' : '*',
        'Access-Control-Allow-Credentials' : true,
        'Location' : process.env.frontend_url
        });

        res.end("");

}


/*

-------------------------Function check user session cookies 


*/


function checkUserSessionCookies(req,res)
{
    const cookies = req.headers['cookie'];
    let currentUser = null;

    if(cookies)
    {
        cookieObj = cookiesParse.parse(cookies)
        
        if(cookieObj.hasOwnProperty('L_Key'))
        {
            currentUser = login.logged_users.find((User, index)=>{
                    if (User.s_key === cookieObj.L_Key)
                        {
                            loggedUserIndex = index;
                            return true;
                        }
                })
        }
    }

    if(currentUser == null)
    {
        res.writeHead('403', 'Forbidden', {
            'Access-Control-Allow-Origin' : process.env.frontend_url,
            'Access-Control-Allow-Credentials' : true,
        });

        res.end();
    }
    else
    {
        res.writeHead('200', 'OK', {
            'Content-Type' : 'application/json',
            'Access-Control-Allow-Origin' : process.env.frontend_url,
            'Access-Control-Allow-Credentials' : true,
        });

        res.end(JSON.stringify({user : process.env.user_name}));
    }
}


/*

-------------------------Function send user configuration 


*/

function getUserPanel(req,res)
{
    let panelUrl = process.env.panel_url;
    
    const cookies = req.headers['cookie'];

    if(cookies)
    {
        cookieObj = cookiesParse.parse(cookies);

        if(cookieObj.hasOwnProperty('L_Key'))
        {

            let currentUser = null;
            let loggedUserIndex = -1;

                panelUrl = process.env.panel_url;

                currentUser = login.logged_users.find((User, index)=>{
                    if (User.s_key === cookieObj.L_Key)
                        {
                            loggedUserIndex = index;
                            return true;
                        }
                })
                    
            if(currentUser)
            {
             
                const newData = new Date();

                const timeElipsed = checkDates(currentUser.lastRequest , newData);

                if(timeElipsed < lastRequestTime) 
                {
                
                 
                    delete login.logged_users[loggedUserIndex].lastRequest;

                    login.logged_users[loggedUserIndex].lastRequest = newData;
                    
                    fs.readFile(path.join(__dirname, process.env.user_dir, currentUser.user_id, "config.json"),(err,buffer)=>{
                        if(err)
                        {
                            panelUrl = process.env.panel_url;
                            config.addlog_error('getUserPanel', 'read user config.js file error : line 914 (routeFunctions.js)');
                            respError.sendRespError(res, 500, respError.serverErrors['fileReadError'], "fileReadError", {'Access-Control-Allow-Origin' : panelUrl, 'Access-Control-Allow-Credentials' : true});
                        }
                        else
                        {
                            const jsonOb = JSON.parse(buffer)
                    
                            if(!jsonOb)
                            {
                                // console.log("Read File Error",err)

                                config.addlog_error('getUserPanel', 'JSON.parse error : line 926');

                                panelUrl = process.env.panel_url;

                                respError.sendRespError(res,500, respError.respErrors['jsonParseError'], "jsonParseError", {'Access-Control-Allow-Origin' : panelUrl, 'Access-Control-Allow-Credentials' : true})
                            }
                            else
                            {

                                res.writeHead(200,{'Content-Type' : 'application/json',
                                    'Access-Control-Allow-Origin' : panelUrl,
                                    'Access-Control-Allow-Credentials' : true,
                                    });
                        
                                res.end(JSON.stringify(jsonOb),null, "\t");
                                // res.json(jsonOb);

                            }
                            
                        }
                    });

                    return;
                }
                
            } 

        }
    }

    respError.sendRespError(res, 400, respError.respErrors['accessError'], "accessError",{
        'Access-Control-Allow-Origin' : panelUrl,
        'Access-Control-Allow-Credentials' : true,});

}



/*

-------------------------Functions check user login for another server


*/


function checkUserLogin(req,res)
{
    var buffer = "";

    req.on('data', (data)=>{
        buffer += data
    });

    req.on('end', ()=>{

        var jsonObj = {};

        if(req.ip == process.env.apiServers_ip)
        {
            try
            {
                jsonObj = JSON.parse(buffer);
            }
            catch(err)
            {
                res.setHeader('Access-Control-Allow-Origin', process.env.apiServer_url);

                res.json(
                    {
                        access : 'denied',
                        user_logged : "no-access"
                    }
                );

                return;
            }
            
            if(jsonObj != undefined)
            {
                const auc_k = jsonObj['auc_k'];
                const api_key = jsonObj['api_key'];

                if(typeof(auc_k) == "string" && api_key === process.env.api_key)
                {
                    if(req.headers.hasOwnProperty('origin'))
                    {
                        if(req.headers['origin'] === process.env.apiServer_origin)
                        {
                            let loggedUser_index = -1;

                            loggedUser_index = login.logged_users.findIndex((userItem)=>{
                                if(auc_k === userItem['api_ext_key'])
                                    return true;
                            
                            });

                            if(loggedUser_index != -1)
                            {
                                
                                const newDate = new Date();

                                const timeElipsed = checkDates(login.logged_users[loggedUser_index].lastRequest, newDate);

                                if(timeElipsed > veryfyAccountLinkTime)                                                                           
                                    login.logged_users.splice(loggedUser_index,1);
                                else
                                {

                                    delete login.logged_users[loggedUser_index].lastRequest;
                                    login.logged_users[loggedUser_index].lastRequest = newDate;

                                    res.setHeader('Access-Control-Allow-Origin', process.env.apiServer_url);

                                    res.json(
                                        {
                                            access : 'OK',
                                            user_logged : "yes",
                                            user_id : login.logged_users[loggedUser_index]['user_id']
                                        }
                                    );

                                    return;
                                }
                                
                            }
     
                        }
                    }
                }
            }
        }

        res.setHeader('Access-Control-Allow-Origin', process.env.apiServer_url);

        res.json(
            {
                access : 'denied',
                user_logged : "no-access"
            }
        );

        return;

    });

}

module.exports ={
    setCookieAndRedirect,
    logout_user,
    delete_user,
    createNewUser,
    getUserPanel,
    clearSignupUsers,
    checkUserLogin,
    checkUserSessionCookies,
    clearSigninUsers,
    checkDates,
    lastRequestTime,
    intervaSigninlHandle,
    intervaSignuplHandle
}