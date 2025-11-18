/**
 * Created by Majid on 5/17/2018.
 */
let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp'),
    winston = require('winston');

let schema = mongoose.Schema,
    packageSizesSchema = new schema({
        name: { type: String },
        detail: { type: String },
        charges: { type: Number },
        image: { type: String },
        vehicleTypeIds: [{ type: schema.ObjectId, ref: 'vehicleTypes' }]
    });

packageSizesSchema.plugin(timestamps, 'true');

const packageSizesObject = mongoose.model('packageSizes', packageSizesSchema);

packageSizesObject.findOne({}).then(packageSizesFound => {
    if (!packageSizesFound) {
        let packageSizesArray = [
            {
                name: 'Small',
                detail: 'Fits in Backpack on a Bike.',
                charges: 0.5,
                image: 'https://runnahs.s3.ap-southeast-1.amazonaws.com/general/1000X1000/1526967696608-pickup_size_small.png',
                vehicleTypeIds: ['5b0542a7377b3611f0b4a68b']
            },
            {
                name: 'Medium',
                detail: '1-2 Seat Spaces in a Car.',
                charges: 1.0,
                image: 'https://runnahs.s3.ap-southeast-1.amazonaws.com/general/1000X1000/1526967720181-pickup_size_medium.png',
                vehicleTypeIds: ['5b0542a7377b3611f0b4a68b']
            },
            {
                name: 'Large',
                detail: 'Back Seat of a Minivan/Pickup Truck.',
                charges: 7.5,
                image: 'https://runnahs.s3.ap-southeast-1.amazonaws.com/general/1000X1000/1526967763159-pickup_size_large.png',
                vehicleTypeIds: ['5b0542a7377b3611f0b4a68c', '5b0542a7377b3611f0b4a68d']
            },
            {
                name: 'X-Large',
                detail: 'Back of a Full Size Van.',
                charges: 10,
                image: 'https://runnahs.s3.ap-southeast-1.amazonaws.com/general/1000X1000/1526967803975-pickup_size_xlarge.png',
                vehicleTypeIds: ['5b0542a7377b3611f0b4a68e']
            },
            
            {
                name: 'Huge',
                detail: 'Back of a Truck.',
                charges: 15,
                image: 'https://runnahs.s3.ap-southeast-1.amazonaws.com/general/1000X1000/1526967858897-pickup_size_huge.png',
                vehicleTypeIds: ['5b0542a7377b3611f0b4a68f']
            }
        ];

        packageSizesObject.insertMany(packageSizesArray, err => {
            if (err) {
                winston.error(err);
            } else {
                winston.info('Default package sizes are created successfully.');
            }
        });
    }
    else {
        winston.info('Default package sizes already exists.');
    }
});

module.exports = packageSizesObject;