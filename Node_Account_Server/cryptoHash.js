const {
  pbkdf2Sync,
} = require('node:crypto');




function hashPassoword(salt, pass)
{
    const key = pbkdf2Sync(pass, salt, 100000, 64, 'sha256');
    return key.toString('hex');
}

function veryfiPassoword(salt, password, hashPassword)
{
    const hashPass = hashPassoword(salt, password);
    return hashPass === hashPassword
}

module.exports={
    hashPassoword,
    veryfiPassoword
}

