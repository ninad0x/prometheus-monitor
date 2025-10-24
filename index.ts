import express from "express"
import type { Request, Response, NextFunction } from "express";
import client from "prom-client"


// create counter for increasing count
const requestCounter = new client.Counter({
    name: "http_request_total",
    help: "Total number of HTTP requests",
    labelNames: ["method", "route", "status_code"]
})

// create gauge
const activeRequestGauge = new client.Gauge({
    name: "active_requests",
    help: "Number of active requests"
})


// create histogram
const httpRequestDurationMiliseconds = new client.Histogram({
    name: 'http_request_duration_ms',
    help: 'Duration of HTTP requests in ms',
    labelNames: ['method', 'route', 'code'],
    buckets: [0.1, 5, 15, 50, 100, 300, 500, 1000, 3000, 5000] // Define your own buckets here
});

function middleware(req:Request, res:Response, next:NextFunction) {
    if (req.path !== "/metrics") {
        activeRequestGauge.inc()
    }
    const startTime = Date.now();

    // add event handler
    res.on('finish', () => {
        const endTime = Date.now();
        console.log(`Time taken is ${endTime - startTime} ms for`);

        // Increment counter
        requestCounter.inc({
            method: req.method,
            route: req.route ? req.route.path : req.path,
            status_code: res.statusCode
        });
        
        if (req.path !== "/metrics") {
            activeRequestGauge.dec()
        }

        // collect data for histograms
        httpRequestDurationMiliseconds.observe({
            method: req.method,
            route: req.route ? req.route.path : req.path,
            code: res.statusCode
        }, endTime - startTime)
        
    });

    next()
    
}



const app = express()
app.use(middleware)


app.get("/cpu", async (req, res) => {

    await new Promise(s => setTimeout(s, Math.random() * 1000))

    res.json({
        message: "cpu"
    })
})


app.get("/users", (req, res) => {

    res.json({
        message: "user"
    })    
})


app.get("/metrics", async (req, res) => {
    const metrics = await client.register.metrics()
    res.set('Content-type', client.register.contentType)
    res.end(metrics)
})


app.listen(3000)