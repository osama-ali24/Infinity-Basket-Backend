'use strict';

const mongoose = require('mongoose'),
    mongoose_timestamps = require('mongoose-timestamp'),
    schema = mongoose.Schema;

let contactData = new schema({
    name: {type: String},
    message: {type: String},
    email: {type: String, required: true},
    userType: {type: String, required: true}
});

contactData.plugin(mongoose_timestamps);

mongoose.model('contactData', contactData);
