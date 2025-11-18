/**
 * Created by Raza on 9/6/2017.
 */
var mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

var Schema = mongoose.Schema;

var deliveryCharges = new Schema({
    type: {
        type: String,
        required: true,
        enum: ['Custom Pick Order', 'Normal Order']
    },
    startRange: {
        type: Number,
        required: true
    },
    endRange: {
        type: Number,
        required: true
    },
    charges: {
        type: Number,
        required: true
    }
});

deliveryCharges.plugin(timestamps);
const deliveryChargesData = mongoose.model('deliveryCharges', deliveryCharges);

let deliveryChargesRanges = [{
    startRange: 0,
    endRange: 29,
    charges: 5,
    type: 'Normal Order'
}, {
    startRange: 30,
    endRange: 99,
    charges: 8,
    type: 'Normal Order'
}, {
    startRange: 100,
    endRange: 199,
    charges: 10,
    type: 'Normal Order'
}, {
    startRange: 200,
    endRange: 499,
    charges: 14,
    type: 'Normal Order'
}, {
    startRange: 500,
    endRange: 699,
    charges: 18,
    type: 'Normal Order'
}, {
    startRange: 700,
    endRange: 899,
    charges: 20,
    type: 'Normal Order'
}, {
    startRange: 900,
    endRange: 10000000,
    charges: 40,
    type: 'Normal Order'
}];



deliveryChargesData.findOne({}, (err, data) => {
    if (!data) {
        deliveryChargesData.insertMany(deliveryChargesRanges, err => {
            if (err) {
                winston.error(err);
            }
        });
    }
});

module.exports = deliveryChargesData;