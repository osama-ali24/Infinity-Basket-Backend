/**
 * Created by Mushahid on 07/16/2018.
 */

let mongoose = require('mongoose');

let schema = mongoose.Schema,

    banksSchema = new schema({
        name: { type: String, default: '' },
        country: { type: String, default: '' },
        isArchive: { type: Boolean, default: false },
    });


const bankObject = mongoose.model('banks', banksSchema);

module.exports = bankObject;