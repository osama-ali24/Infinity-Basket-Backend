const express = require('express'),
    path = require('path'),
    // favicon = require('serve-favicon'),
    logger = require('morgan'),
    cookieParser = require('cookie-parser'),
    bodyParser = require('body-parser'),
    session = require('express-session'),
    flash = require('connect-flash'),
    expressValidator = require('express-validator'),
    // mongoStore = require('connect-mongo')(session),
    http = require('http'),
    chalk = require('chalk'),
    winston = require('winston'),
    // timeout = express.timeout, // express v3 and below
    timeout = require('connect-timeout'), // express v4
    minifyHTML = require('express-minify-html'),
    compression = require('compression'),
    validations = require('./expressValidator'),
    redis = require('redis'),
    RedisStore = require('connect-redis')(session),
    siteMap = require('./sitemap');
const swaggerUi = require('swagger-ui-express');


const outputFile = './swagger-output.json'
const swaggerAutogen = require('swagger-autogen')();
var endpointsFiles;


const app = express();

// view engine setup
app.set('views', path.join(__dirname, '../app/views'));
app.set('view engine', 'jade');

// uncomment after placing your favicon in /public
// app.use(favicon(path.join(__dirname, 'public', 'favicon.ico')));
app.use(logger('dev'));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(bodyParser.json({ limit: '50mb' }));
app.use(expressValidator(validations));



app.use(timeout(120000));
app.use(haltOnTimedout);

function haltOnTimedout(req, res, next) {
    if (!req.timedout) next();
}


require('./config')(err => {
    if (err) {
        winston.error(err);
    } else {
        // Normalize a port into a number, string, or false.
        function normalizePort(val) {
            var port = parseInt(val, 10);

            if (isNaN(port)) {
                // named pipe
                return val;
            }

            if (port >= 0) {
                // port number
                return port;
            }

            return false;
        }

        /**
         * Event listener for HTTP server "error" event.
         */

        function onError(error) {
            if (error.syscall !== 'listen') {
                throw error;
            }

            var bind = typeof port === 'string' ?
                'Pipe ' + port :
                'Port ' + port;

            // handle specific listen errors with friendly messages
            switch (error.code) {
                case 'EACCES':
                    console.error(bind + ' requires elevated privileges');
                    process.exit(1);
                    break;
                case 'EADDRINUSE':
                    console.error(bind + ' is already in use');
                    process.exit(1);
                    break;
                default:
                    throw error;
            }
        }

        /**
         * Event listener for HTTP server "listening" event.
         */

        function onListening() {
            var addr = server.address();
            var bind = typeof addr === 'string' ?
                'pipe ' + addr :
                'port ' + addr.port;
            console.log(chalk.bold.green('Server is listening on', bind));
        }

        // Create HTTP server.
        var server = http.createServer(app);

        /**
         * Get port from environment and store in Express.
         */
        // var port = normalizePort(config.PORT || '3000');
        var port = normalizePort(config.PORT ? `${config.PORT}${process.env.NODE_APP_INSTANCE}` : '3930');

        server.listen(port);
        server.on('error', onError);
        server.on('listening', onListening);

        var origin = '*';

        // CORS middleware
        const allowCrossDomain = function (req, res, next) {
            var allowedOrigins = [
                'http://localhost:3950',
                'http://localhost:3940',
                'https://localhost:3940',
                'https://stagingadmin.myinfinitybasket.com',
                'https://stagingmerchant.myinfinitybasket.com',
                'https://stagingweb.myinfinitybasket.com',
                'http://localhost:3000',
                'https://admin.myinfinitybasket.com',
                'https://merchant.myinfinitybasket.com',
                'https://myinfinitybasket.com',
                'http://115.167.75.117:3940',
                'http://115.167.75.117:3950',
                'http://115.167.75.117'
            ];
            origin = req.headers.origin;
            console.log("my origin", origin)

            if (allowedOrigins.indexOf(origin) > -1) {
                origin = req.headers.origin;
            } else {
                origin = '*';
            }

            console.log('******************************************');
            console.log('******************************************');
            console.log('*********** Cors Request logs ************');
            console.log('******************************************');
            console.log('******************************************');

            console.log(origin);

            res.header('Access-Control-Allow-Origin', origin);
            res.header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE');
            res.header('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With, Access-Control-Allow-Headers');
            res.header('Access-Control-Allow-Credentials', true);
            res.header('Cache-Control', 'private, no-cache, no-store, must-revalidate');
            next();
        };
        app.use(allowCrossDomain);
        app.use((req, res, next) => {

            if (req.method === 'OPTIONS') {
                console.log('!OPTIONS');
                console.log('******************************************');
                console.log('******************************************');
                console.log('*********** Cors Request logs 1************');
                console.log('******************************************');
                console.log('******************************************');
                console.log(origin);
                console.log(req.headers.origin);
                var headers = {};
                // IE8 does not allow domains to be specified, just the *
                // headers["Access-Control-Allow-Origin"] = req.headers.origin;
                headers['Access-Control-Allow-Origin'] = origin;
                // headers["Access-Control-Allow-Origin"] = "*";
                headers['Access-Control-Allow-Methods'] = 'POST, GET, PUT, DELETE';
                headers['Access-Control-Allow-Credentials'] = true;
                headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Requested-With, Access-Control-Allow-Headers';
                headers['Cache-Control'] = 'private, no-cache, no-store, must-revalidate';
                res.writeHead(200, headers);
                res.end();
            } else {
                return next();
            }
        });
        app.use(function (req, res, next) {
            res.locals.NODE_ENV = process.env.NODE_ENV || 'development';
            next();
        });

        app.use(cookieParser());

        if (config.env === 'production' || config.env === 'staging') {
            app.set('view cache', true);
            app.use(compression({ level: 9 }));

            app.use(minifyHTML({
                override: true,
                exception_url: false,
                htmlMinifier: {
                    removeComments: true,
                    collapseWhitespace: true,
                    collapseBooleanAttributes: true,
                    removeAttributeQuotes: true,
                    removeEmptyAttributes: true,
                    minifyJS: true
                }
            }));
        }

        let staticFileOptions = {
            dotfiles: 'ignore',
            etag: false,
            index: false,
            maxAge: '7d',
            redirect: false,
            setHeaders: function (res, path, stat) {
                res.set('x-timestamp', Date.now());
                res.set('Cache-Control', 'public, max-age=7200');
                res.set('Expires', 7200);
            }
        };

        app.use(express.static(path.join(__dirname, '../public'), staticFileOptions));
        
        // Serve uploaded files from the uploads directory
        const uploadsDir = path.join(__dirname, '../uploads');
        app.use('/uploads', express.static(uploadsDir, staticFileOptions));
        
        // Ensure uploads directory exists
        const fs = require('fs');
        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
        }

        // app.use(session({
        //     secret: config.session.secret,
        //     store: new mongoStore({
        //         url: config.mongodb.host + config.mongodb.db_name,
        //         ttl: 14 * 24 * 60 * 60,
        //         clear_interval: 3600
        //     }),
        //     resave: true,
        //     saveUninitialized: true,
        //     cookie: {
        //         maxAge: 100 * 24 * 3600 * 1000,
        //         httpOnly: true,
        //     }
        // }));

        global.redisClient = redis.createClient({
            port: config.redis.port, // Your Redis Port
            host: config.redis.host, // Your hostanme or IP address,
        });
        global.redisClient.on('connect', () => {
    console.log('Redis connected successfully!');
});
global.redisClient.on('error', (err) => {
    console.error('Redis connection error:', err);
});

        global.redisClient.on('error', (err) => { winston.error(err); });

        global.redisClient.on('connect', function () { winston.info(chalk.bold.green('Launching Redis Server...')); });

        app.use(session({
            secret: config.session.secret,
            store: new RedisStore({
                host: config.redis.host,
                port: config.redis.port,
                client: global.redisClient,
                ttl: 14 * 24 * 60 * 60,
                clear_interval: 3600
            }),
            saveUninitialized: false,
            // clearExpired: true,
            resave: true,
            // checkExpirationInterval: 900000,
            cookie: {
                maxAge: 1000 * 3600 * 24 * 100
            }, // remember for 7 days
        }));
        app.use(flash());

        var passport = require('./passport');
        app.use(passport.initialize());
        app.use(passport.session());

        const errors = require('./errors');

        siteMap(app);

        endpointsFiles = require('./routes')(app)

        const doc = {
            info: {
                version: "1.0.0",
                title: "Infinity Basket APIs",
                description: ""
            },
            // host: "api.myinfinitybasket.com",
           host:"https://localhost:3930",
            basePath: "/api/v1/en/",
            schemes: ['http', 'https'],
            consumes: ['application/json'],
            produces: ['application/json'],
            securityDefinitions: {
                api_key: {
                    type: "apiKey",
                    name: "Cookie",
                    in: "header"
                },
            }
        }

        //swaggerAutogen(outputFile, endpointsFiles,doc)
        const swaggerFile = require('../swagger-output.json');
        app.use('/doc', swaggerUi.serve, swaggerUi.setup(swaggerFile))



        app.get('/health/check', (req, res, next) => {
            return res.json({
                success: 1,
                message: 'Infinity Server is running.',
                response: 200,
                data: {}
            });
        });

        app.get('/', (req, res, next) => {
            return res.json({
                success: 1,
                message: 'Infinity Server is running',
                response: 200,
                data: {}
            });
        });

        // catch 404 and forward to error handler
        app.use((req, res, next) => {
            var err = new Error('Not Found' + req);
            err.status = 404;
            next(err);
        });

        // error handlers
        app.use((err, req, res, next) => {
            console.log(err);
            res.status(err.status || 500);
            if (err.status !== 404) {
                winston.error(err);
            }

            if (err.message && typeof err.message === 'number') {
                err.msgCode = err.message;
            }

            if (err.name == 'ValidationError') {
                res.json({
                    success: 0,
                    message: err.errors,
                    response: 200,
                    data: {}
                });
            } else {
                if (err.msgCode == '0003') {
                    res.status(401);
                    err.status = 401;
                }
                if (err.msgCode == '0004') {
                    res.status(403);
                }

                if (err.status == 404) {
                    res.json({
                        success: 0,
                        message: 'Not Found.',
                        response: 404,
                        data: {}
                    });
                } else if (err.status == 401) {
                    res.json({
                        success: 0,
                        message: errors[err.msgCode].msg.EN,
                        response: 401,
                        data: {}
                    });
                } else {
                    if (!err.msgCode) {
                        res.status(500);
                        res.json({
                            success: 0,
                            message: 'Something went wrong. Please try again.',
                            response: 500,
                            data: {}
                        });
                    } else {
                        res.status(200);
                        if (req.url.indexOf('/fr/') >= 0) {
                            res.json({
                                success: 0,
                                message: errors[err.msgCode].msg.FR,
                                response: 400,
                                data: {}
                            });
                        } else {
                            res.json({
                                success: 0,
                                message: errors[err.msgCode].msg.EN,
                                response: 400,
                                data: {}
                            });
                        }
                    }
                }
            }
        });


        const socketManager = require('./socketIo/socket_connection_handler');
        socketManager.socketConnectInitialization(server);

        require('./scheduler');

        const dbSeed = require('./deSeeder');
        dbSeed.createAll();
    }
});

module.exports = app;