/*
    Programmer: Muhammad Waqar
    Date: March 01, 2018.
    This file will be used as common file for all routes of PamperMoi
*/

const Agenda = require('agenda');

const connectionOptions = {
  useNewUrlParser: true,
  useUnifiedTopology: true
};

let creds = {
    db: {
        address: `${config.mongodb.credentials.username}:${config.mongodb.credentials.password}@${config.mongodb.host}${config.mongodb.db_name}?authSource=admin`,
        options: connectionOptions
    }, processEvery: '2 seconds'
}

console.log(creds);

let agenda = new Agenda(creds);

let pushJob = (data, type) => {
    agenda.now('pushNotification', {
        type: type,
        notificationInfo: data
    });
};

module.exports = {
    pushJob
};