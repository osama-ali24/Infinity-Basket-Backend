'use strict'; // NOSONAR

var mongoose = require('mongoose'),
    Schema = mongoose.Schema;


var globalOnlineUsers = new Schema({
    userId: { type: String },
    userType: { type: String },
    socketId: { type: [String], default: [] }
});

mongoose.model('globalOnlineUsers', globalOnlineUsers);
