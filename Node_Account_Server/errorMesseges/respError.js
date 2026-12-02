

/*
---------------------sendResponseErrorMessages-------------------------

*/

const signupErrors = {
    "badNameValue" : "Podano niedozwolony format",
    "badSurnameValue" : "Podano niedozwolony format",
    "badEmailValue" : "Podano niedozwolony format",
    "badPasswordValue" : "Podano niedozwolony format",
}

const respErrors = {

    "jsonStringify" : "Podano nieprawidłowe dane w formacie json",
    "jsonParseError" : "Podano nieprawidłowe dane w formacie json",
    "acessError" : "Odmowa dostępu",
    "badParamValue" : "Podano nieprawidłowe dane w parametrze url",
}

const serverErrors = {
    "loginServerError" : "Błąd serwera. Logowanie nie może zotać ukończone",
    "fileConfigReadError" : "Błąd odczytu plików konfiguracyjnych użytkownika",
    "fileConfigWtiteError" : "Błąd zapisu plików konfiguracyjnych użytkownika",
    "fileReadError" : "Błąd odczytu pliku",
    "createUserDirError" : "Nie można utworzyć katalogo dla użytkownika",
    "createDatabaseError"  :"Nie można dodać wpisu do bazy danych"
}



/*

-------------------------Function send response error message on json


*/

function sendRespError(res, code, message, status, headers)
{
    const resp = {
        "status": status,
        "code": code,
        "message": message,
      }

    // res.setHeader('conten-type', 'application/json');
    headers['Content-Type'] = 'application/json';

    res.writeHead(code,headers);
    
    res.end(JSON.stringify(resp), null, "\t");

}

function sendErrorServerResponse(res, errorMessage)
{

    res.writeHead(500, "Internal Server Error",{'Content-Type' : 'text/html'});

    res.end(`<span style = "position : absolute; font-size : 24px; text-align : center; margin-top : 40px; margin-left : 10%; width : 80%">${errorMessage}</span>`);
}


module.exports={
    sendErrorServerResponse,
    sendRespError,
    respErrors,
    serverErrors,
    signupErrors
}