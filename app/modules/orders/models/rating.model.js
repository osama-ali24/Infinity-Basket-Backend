let mongoose = require('mongoose'), winston = require('winston'),
    timestamps = require('mongoose-timestamp'),
    Schema = mongoose.Schema;

let ratingSchema = new Schema({
    merchantId: {
        type: Schema.Types.ObjectId,
        default: null,
        ref: 'accounts'
    },
    userId: {
        type: Schema.Types.ObjectId,
        required: true,
        ref: 'accounts'
    },
    merchantRating: { type: Number, default: 0 },
    spRating: { type: Number },
    orderId: {
        type: Schema.Types.ObjectId,
        required: true,
        ref: 'orders'
    },
    spId: {
        type: Schema.Types.ObjectId,
        required: true,
        ref: 'accounts'
    },
    feedback: { type: String, default: '' }
});

ratingSchema.plugin(timestamps, true);

module.exports = mongoose.model('ratings', ratingSchema);