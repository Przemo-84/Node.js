const sql = require("./sql.js");


async function queryUserByName(UserName, method)          // Get Delete User by  name (method select or delete)
{

  let result = null;

  try
  {
      if(method=='select')
        result = await sql.sql`select * from ${sql.sql(process.env.users_table)} where lower(email)=lower(${UserName})`.execute();
      else if(method=='delete')
        result = await sql.sql`delete from ${sql.sql(process.env.users_table)} where lower(email)=lower(${UserName})`.execute();
      
      return result;
  }
  // await sql.end();
  catch(error)
  {
    console.log("Postgres connection error : ",error);
    return null;
  }

};


async function createNewUser(user_id, name, surname, email, password, salt)          // Get User by  name
{
  let result = null;

  result = await sql.sql`insert into ${sql.sql(process.env.users_table)} values(${user_id},${name},${surname},${password},${email}, false, 'employer', ${salt})`.execute();
 
  return result;
};


async function changeUserData(UserName, name, surname, password, email, salt)        // Change user password or email or name
{
  
  let result = null;
  try
  {
        if(name != null && surname != null)
          result = await sql.sql`update ${sql.sql(process.env.users_table)} set name = ${name}, surname = ${surname} where lower(email)=lower(${UserName})`.execute();
        else if(password != null)
          result = await sql.sql`update ${sql.sql(process.env.users_table)} set password = ${password}, password_salt = ${salt} where lower(email)=lower(${UserName})`.execute();
        else if(email != null)
          result = await sql.sql`update ${sql.sql(process.env.users_table)} set email = ${email}  where lower(email)=lower(${UserName})`.execute();
   
    return result;
  }
  catch(error)
  {
    console.log("Postgres connection error : ",error);
    return null;
  }
 
};

module.exports={
  queryUserByName : queryUserByName,
  createNewUser,
  changeUserData,
}