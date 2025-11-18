'use strict';

const mongoose = require('mongoose'),
    mongoose_timestamps = require('mongoose-timestamp'),
    schema = mongoose.Schema;



let countryCodes = new schema({
    code: { type: String, default: '' },
    name: { type: String, default: '' },
    status: { type: Number, default: 1 } // 0: In Active, 1: Active
});

countryCodes.plugin(mongoose_timestamps);

mongoose.model('countryCodes', countryCodes);