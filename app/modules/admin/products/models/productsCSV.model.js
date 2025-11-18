/**
 * Created by Mohsin Jillani on 20/08/2020.
 */
'use strict';

let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

let Schema = mongoose.Schema;

let productCSVFiles = new Schema({
    csvUrl: { type: String, default: '' },
    isImported: { type: Boolean, default: false },
    isErrorOccurred: { type: Boolean, default: false },
    errorData: {
        errMessage: { type: String, default: null },
        lineNumber: { type: Number, default: null },
        actualError: { type: String, default: null }
    }
});

productCSVFiles.plugin(timestamps);

module.exports = mongoose.model('productCSVFiles', productCSVFiles);