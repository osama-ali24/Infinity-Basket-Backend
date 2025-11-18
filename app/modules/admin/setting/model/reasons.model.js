/**
 * Created by Majid on 6/8/2018.
 */
let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp'),
    winston = require('winston');

let Schema = mongoose.Schema;

let reasonsSchema = new Schema({
    reason: { type: String, required: true},
    userType: { type: String, required: true },
    type: { type: String, required: true },
    isArchive: { type: Boolean, default: false }
});

reasonsSchema.plugin(timestamps);

const reasonsModel = mongoose.model('reasons', reasonsSchema);

// seed documents
let reasons = [
    {
        userType: 'sp',
        reason: 'Customer refused to accept',
        type: 'orderCancellation'
    },
    {
        userType: 'sp',
        reason: "Customer didn\'t show up",
        type: 'orderCancellation'
    },
    {
        userType: 'sp',
        reason: "Couldn\'t reach",
        type: 'orderCancellation'
    },
    {
        userType: 'sp',
        reason: "Other reason",
        type: 'orderCancellation'
    }
];

reasonsModel.find({}, (err, reasonsListing) => {
    if ( !reasonsListing.length ) {
        reasonsModel.insertMany(reasons, (err) => {
            if ( err ) {
                winston.error(err);
            }
        });
    }
});

module.exports = reasonsModel;