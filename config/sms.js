const winston = require('./winston'),
    request = require('request');

exports.sendMessage = (messageObject, callBack) => {
    // if (global.config && global.config.env && global.config.env === 'development') {
    //     if (callBack) {
    //         return callBack(null, {});
    //     } else {
    //         return;
    //     }
    // }
    try {

        let data = {
            api_token: '1125a6c39f47a4eef97f10cf888ba9df3775156749',
            api_secret: 'infinitySMS',
            to: messageObject.to.replace('+', ''),
            from: 8584,
            message:  messageObject.text.trim()
        };

        let requestOptions = {
            headers: {'content-type': 'application/json'},
            url: 'https://lifetimesms.com/json',
            body: JSON.stringify(data),
        };

        console.log(requestOptions)

        console.log('Sending SMS ****** ' +  messageObject.to + messageObject.text)
        return request.post(requestOptions, (error, response, body) => {
            if (body) {
                let responseData = JSON.parse(body);
                if (responseData && responseData.messages[0].status === 1) {
                    winston.info('SMS Message has been send successfully to: ' + messageObject.to + ' & MessgeId: ' + responseData.messages[0].messageid);
                    if (callBack) {
                        return callBack(null, responseData);
                    }
                } else {
                    winston.error(responseData);
                    if (callBack) {
                        return callBack(responseData);
                    }
                }
                return;
            } else {
                if (callBack) {
                    return callBack({message: 'Error occurred while sending sms.'});
                }
                return;
            }
        });
    } catch (err) {
        winston.error(JSON.stringify(err));
    }
};
