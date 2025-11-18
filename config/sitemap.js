const {SitemapStream, streamToPromise} = require('sitemap');
const {createGzip} = require('zlib');
const {Readable} = require('stream'),
    mongoose = require('mongoose')

let sitemap;

module.exports = (app) => {


    app.get('/sitemap.xml', async (req, res) => {

        const accounts = mongoose.model('accounts'),
            products = mongoose.model('products');

        res.header('Content-Type', 'application/xml');
        res.header('Content-Encoding', 'gzip');
        // if we have a cached entry send it
        if (sitemap) {
            res.send(sitemap);
            return;
        }

        try {
            const smStream = new SitemapStream({hostname: 'https://myinfinitybasket.com/'});
            const pipeline = smStream.pipe(createGzip());

            // pipe your entries or directly write them.
            smStream.write({url: 'https://myinfinitybasket.com/'});
            smStream.write({url: 'https://myinfinitybasket.com/custom-pickup'});
            smStream.write({url: 'https://myinfinitybasket.com/register-login'});
            smStream.write({url: 'https://myinfinitybasket.com/vendors'});
            smStream.write({url: 'https://myinfinitybasket.com/place-order'});
            smStream.write({url: 'https://myinfinitybasket.com/payment'});
            smStream.write({url: 'https://myinfinitybasket.com/orders'});
            smStream.write({url: 'https://myinfinitybasket.com/new-address'});
            smStream.write({url: 'https://myinfinitybasket.com/address-book'});
            smStream.write({url: 'https://myinfinitybasket.com/share-and-earn'});
            smStream.write({url: 'https://myinfinitybasket.com/my-profile'});
            smStream.write({url: 'https://myinfinitybasket.com/edit-address'});
            smStream.write({url: 'https://myinfinitybasket.com/my-cart'});
            smStream.write({url: 'https://myinfinitybasket.com/pickup-service'});
            smStream.write({url: 'https://myinfinitybasket.com/forgot-password'});
            smStream.write({url: 'https://myinfinitybasket.com/reset-password'});
            smStream.write({url: 'https://myinfinitybasket.com/manage-profile'});

            let fetchMerchants = await accounts.find({
                isMerchant: true
            }, {'merchantData.alias': 1});

            fetchMerchants.forEach(async merchant => {
                smStream.write({url: 'https://myinfinitybasket.com/vendor/' + merchant.merchantData.alias});
            });

            let fetchProducts = await products.find({}, {alias: 1, merchant: 1}).populate({
                path: 'merchant',
                select: 'merchantData'
            });

            fetchProducts.forEach(async product => {
                smStream.write({url: 'https://myinfinitybasket.com/vendor/' + product.merchant.merchantData.alias + '/product/' + product.alias});
            });

            // cache the response
            streamToPromise(pipeline).then(sm => sitemap = sm);
            // make sure to attach a write stream such as streamToPromise before ending
            smStream.end();
            // stream write the response
            pipeline.pipe(res).on('error', (e) => {
                throw e
            });
        } catch (e) {
            console.error(e)
            res.status(500).end()
        }
    })
}
