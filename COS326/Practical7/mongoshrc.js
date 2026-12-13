// ===== TASK 1 FUNCTIONS =====

// Insert points function
function insertPoints(dbName, colName, xcount, ycount) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];
    
    var documents = [];
    
    for (var x = 0; x < xcount; x++) {
        for (var y = 0; y < ycount; y++) {
            documents.push({ x: x, y: y });
        }
    }
    
    var result = collection.insertMany(documents);
    print("Inserted " + result.insertedCount + " documents");
    return result;
}

// Find nearest point function
function findNearest(dbName, colName, xval, yval) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];
    
    var pipeline = [
        {
            $addFields: {
                distance: {
                    $sqrt: {
                        $add: [
                            { $pow: [{ $subtract: ["$x", xval] }, 2] },
                            { $pow: [{ $subtract: ["$y", yval] }, 2] }
                        ]
                    }
                }
            }
        },
        { $sort: { distance: 1 } },
        { $limit: 1 },
        { $project: { _id: 1, x: 1, y: 1, distance: 1 } }
    ];
    
    var result = collection.aggregate(pipeline).toArray();
    
    if (result.length > 0) {
        print("Nearest point to (" + xval + ", " + yval + "):");
        printjson(result[0]);
        return result[0];
    } else {
        print("No documents found");
        return null;
    }
}

// Update Y values function
function updateYVals(dbName, colName, threshold, incr) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];
    
    var result = collection.updateMany(
        { y: { $gt: threshold } },
        { $inc: { y: incr } }
    );
    
    print("Matched " + result.matchedCount + " documents");
    print("Modified " + result.modifiedCount + " documents");
    return result;
}

// Remove documents if Y less than threshold
function removeIfYless(dbName, colName, threshold) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];
    
    var result = collection.deleteMany({ y: { $lt: threshold } });
    
    print("Removed " + result.deletedCount + " documents where y < " + threshold);
    return result;
}

// Clear collection function
function clearCollection(dbName, colName) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];
    
    var result = collection.deleteMany({});
    print("Removed " + result.deletedCount + " documents from " + colName);
    return result;
}

// ===== TASK 2 FUNCTIONS =====

// Import zipcodes data function
function importZipcodes(dbName, colName, filePath) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];
    
    try {
        // Clear existing data first
        collection.deleteMany({});
        print("Cleared existing data from " + colName);
        
        // Read the file
        var fileData = cat(filePath);
        var lines = fileData.split('\n');
        var documents = [];
        
        print("Processing " + lines.length + " lines from file...");
        
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (line.length > 0) {
                try {
                    var doc = JSON.parse(line);
                    documents.push(doc);
                } catch (e) {
                    // Skip invalid lines
                }
            }
        }
        
        print("Parsed " + documents.length + " valid documents");
        
        // Insert all documents
        var result = collection.insertMany(documents);
        print("Successfully imported " + result.insertedCount + " zipcode documents");
        return result;
        
    } catch (e) {
        print("Error importing data: " + e);
        return null;
    }
}

// 1. allStatesPopulation - Using aggregation pipeline
function allStatesPopulation(dbName, colName) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];
    
    var pipeline = [
        {
            $group: {
                _id: "$state",
                population: { $sum: "$pop" }
            }
        },
        {
            $project: {
                _id: 0,
                state: "$_id",
                population: 1
            }
        },
        {
            $sort: { state: 1 }
        }
    ];
    
    var cursor = collection.aggregate(pipeline);
    
    print("State name and population for all states (sorted alphabetically):");
    var count = 0;
    while (cursor.hasNext()) {
        var doc = cursor.next();
        printjson(doc);
        count++;
    }
    print("Total states: " + count);
}

// 2. oneStatePopulation - Using aggregation pipeline
function oneStatePopulation(dbName, colName, stateName) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];
    
    var pipeline = [
        {
            $match: { state: stateName }
        },
        {
            $group: {
                _id: "$state",
                population: { $sum: "$pop" }
            }
        },
        {
            $project: {
                _id: 0,
                state: "$_id",
                population: 1
            }
        }
    ];
    
    var cursor = collection.aggregate(pipeline);
    
    print("State name and population for " + stateName + ":");
    var found = false;
    while (cursor.hasNext()) {
        var doc = cursor.next();
        printjson(doc);
        found = true;
    }
    if (!found) {
        print("No data found for state: " + stateName);
    }
}

// 3. allStatesPopulationMR - Using Map-Reduce
function allStatesPopulationMR(dbName, colName) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];

    // Aggregation pipeline
    var pipeline = [
        {
            $group: {
                _id: "$state",       // Group by state
                population: { $sum: "$pop" } // Sum the population
            }
        },
        {
            $sort: { _id: 1 } // Sort by state name
        }
    ];

    var cursor = collection.aggregate(pipeline);

    print("State name and population for all states (using Aggregation):");
    var count = 0;
    cursor.forEach(doc => {
        printjson({
            state: doc._id,
            population: doc.population
        });
        count++;
    });
    print("Total states processed: " + count);
}


// 4. placesInGrid - Find places within geographic bounds
function placesInGrid(dbName, colName, lat1, lat2, lon1, lon2) {
    var targetDb = db.getSiblingDB ? db.getSiblingDB(dbName) : db;
    var collection = targetDb[colName];
    
    // Query for locations within the specified bounds
    var query = {
        "loc": {
            $geoWithin: {
                $box: [
                    [lon1, lat1],  // Southwest corner [longitude, latitude]
                    [lon2, lat2]   // Northeast corner [longitude, latitude]
                ]
            }
        }
    };
    
    var projection = {
        _id: 0,
        zipcode: "$_id",
        city: 1,
        loc: 1,
        state: 1
    };
    
    var cursor = collection.find(query, projection);
    
    print("Places located between latitudes " + lat1 + " and " + lat2 + 
          " and longitudes " + lon1 + " and " + lon2 + ":");
    
    var count = 0;
    while (cursor.hasNext()) {
        var doc = cursor.next();
        printjson(doc);
        count++;
    }
    
    if (count === 0) {
        print("No places found in the specified area.");
    } else {
        print("Total places found: " + count);
    }
}

// ===== INITIALIZATION =====
print("=== MongoDB Practical 7 Functions Loaded ===");
print("Available functions:");
print(" - importZipcodes(dbName, colName, filePath)");
print(" - allStatesPopulation(dbName, colName)");
print(" - oneStatePopulation(dbName, colName, stateName)");
print(" - allStatesPopulationMR(dbName, colName)");
print(" - placesInGrid(dbName, colName, lat1, lat2, lon1, lon2)");
print(" - insertPoints(dbName, colName, xcount, ycount)");
print(" - findNearest(dbName, colName, xval, yval)");
print(" - updateYVals(dbName, colName, threshold, incr)");
print(" - removeIfYless(dbName, colName, threshold)");
print(" - clearCollection(dbName, colName)");
print("=============================================");