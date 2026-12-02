const path = require('path');
const fs = require('fs');

password_exp = "^(?=.*\\d)(?=.*[A-Z])(?=.*[a-z])(?=.*[^\\w\\d\\s:])([^\\s]){8,16}$";
name_exp = "^[ABCĆDEĘFGHIJKLŁMNOÓPRSŚTUWXYZŹŻabcćdeęfghijklłmnoóprsśtuwxyzźż]*$";


const textContnents = {
    'pl' : 'pl.json',
    'en' : 'en.json',
    'nl' : 'nl.json',
    'fr' : 'fr.json',
    'de' : 'de.json',
    'cz' : 'cz.json',
    'cs' : 'cz.json',
    'az' : 'az.json'
}

/*

-------------------------Function add log to fileLog_errors.txt


*/


function addlog_error(function_name, message)
{
    date = new Date();

    const objectLog = {
        'Date' : date.toDateString(),
        'Time' : date.toLocaleTimeString("it-IT"),
        function_name,
        message
    }

    const fileLogPath = path.join(__dirname,'errorLog.txt');
    fs.appendFile(fileLogPath, JSON.stringify(objectLog, null, '\t')+'\n',(err)=>{
        if(err)
            console.log("Write file log error : ",err);
    });

}

module.exports={
    addlog_error, 
    password_exp,
    name_exp,
    textContnents
}
