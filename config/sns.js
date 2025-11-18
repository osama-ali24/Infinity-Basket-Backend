/*
    Programmer: Muhammad Waqar
    Date: March 01, 2018.
    This file will be used for push notifications
*/

const aws = require('aws-sdk');

let initialize = () => {
    aws.config.update({
        accessKeyId: config.sns.access.accessKeyId,
        secretAccessKey: config.sns.access.secretAccessKey
    });

    aws.config.region = config.sns.access.region;
    let _SNS = new aws.SNS({
        sns: '2010-03-31'
    });

    return _SNS;
};

let androidPlatformApplicationArn = () => {
    return config.platFormApplicationArn.gcm;
};

let iosPlatformApplicationArn = (userType) => {
    if ( userType === 'user' ) {
        return config.platFormApplicationArn.apnUser;
    } else if ( userType === 'sp' ) {
        return config.platFormApplicationArn.apnSP;
    } else {
        return;
    }
};

module.exports = {
    androidPlatformApplicationArn,
    iosPlatformApplicationArn,
    initialize
};