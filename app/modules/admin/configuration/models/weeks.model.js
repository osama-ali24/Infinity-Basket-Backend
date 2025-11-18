/**
 * Created by Raza on 9/6/2017.
 */
var mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

var Schema = mongoose.Schema;

var WeeksSchema = new Schema({
    title: { type: String, required: true },
    weekNumber: { type: Number, required: true },
    weekYear: { type: Number, required: true },
    weekStartDate: { type: Date, required: true },
    weekEndDate: { type: Date, required: true },
    monthTitle: { type: String, required: true },
    monthNumber: { type: Number, required: true },
});

WeeksSchema.plugin(timestamps);

module.exports = mongoose.model('Weeks', WeeksSchema);