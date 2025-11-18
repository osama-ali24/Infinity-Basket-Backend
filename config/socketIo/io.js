/**
 * Created by Raza on 17/8/2017.
 */
"use strict"; // NOSONAR

global.io = null;
// let server, adapter;

const winston = require("../winston"),
    socketio = require("socket.io"),
    // cookie = require('cookie'),
    cookieParser = require("cookie-parser"),
    // passport = require('passport'),
    passportSocketIo = require("passport.socketio"),
    session = require("express-session"),
    // mongoose = require('mongoose'),
    // mongoAdapter = require('socket.io-adapter-mongo'),
    // mongoStore = require('connect-mongo')(session),

    redis = require("redis"),
    redisAdapter = require("socket.io-redis"),
    RedisStore = require("connect-redis")(session);

module.exports = function(server) {
    winston.info("Launching Socket.io server...");

    global.io = socketio(server, {
        pingInterval: 20000,
        pingTimeout: 15000,
        upgradeTimeout: 30000,
        reconnection: true,
        reconnectionDelay: 3000,
        forceNew: true,
        transports: ['websocket'],
        cors: {
            origin: '*',
            credentials: true
        },
    });

    // global.io = socketio(server);

    // ************* */ Socket IO with MongoDb Integration **********************
    // adapter = mongoAdapter(config.mongodb.uri);
    // io.adapter(adapter);
    // io.use(passportSocketIo.authorize({
    //     cookieParser: cookieParser, // the same middleware you registrer in express
    //     key: 'connect.sid', // connect.sid
    //     secret: config.session.secret,
    //     store: new mongoStore({ url: config.mongodb.uri }),
    //     resave: true,
    //     saveUninitialized: true,
    //     cookie: {
    //         maxAge: 100 * 24 * 3600 * 1000,
    //     },
    //     success: onAuthorizeSuccess, // *optional* callback on success
    //     fail: onAuthorizeFail // *optional* callback on fail/error
    // }));

    // ************* */ Socket IO with Redis Integration **********************
    let adapter = redisAdapter({
        host: config.redis.host,
        port: config.redis.port,
    });
    io.adapter(adapter);

    let redisClient = redis.createClient({
        host: config.redis.host,
        port: config.redis.port,
    });
    io.use(
        passportSocketIo.authorize({
            cookieParser: cookieParser, // the same middleware you registrer in express
            key: "connect.sid", // connect.sid
            secret: config.session.secret,
            store: new RedisStore({
                host: config.redis.host,
                port: config.redis.port,
                client: redisClient,
                ttl: 14 * 24 * 60 * 60,
                clear_interval: 3600,
            }),
            resave: true,
            saveUninitialized: true,
            cookie: {
                maxAge: 100 * 24 * 3600 * 1000,
            },
            success: onAuthorizeSuccess, // *optional* callback on success
            fail: onAuthorizeFail, // *optional* callback on fail/error
        })
    );

    function onAuthorizeSuccess(data, accept) {
        winston.info("passport.socketio: accepting socket connection...");
        return accept();
    }

    function onAuthorizeFail(data, message, error, accept) {
        winston.error("Socket connection denied because: " + message);
        return accept(new Error(message));
    }

    return io;
};