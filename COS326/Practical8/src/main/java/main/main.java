package main;

import com.mongodb.client.*;
import org.bson.Document;

import javax.swing.*;
import java.awt.*;
import java.awt.event.ActionEvent;
import java.util.ArrayList;
import java.util.List;

public class main extends JFrame {
    private JTextArea outputArea;
    private MongoClient mongoClient;
    private MongoDatabase database;
    private MongoCollection<Document> facebookCollection;
    private MongoCollection<Document> messagesCollection;

    public main() {
        setTitle("COS326 Practical 8 - MongoDB App");
        setSize(700, 600);
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setLayout(new BorderLayout());

        // Output area
        outputArea = new JTextArea();
        outputArea.setEditable(false);
        add(new JScrollPane(outputArea), BorderLayout.CENTER);

        // Buttons
        JPanel buttonPanel = new JPanel();
        buttonPanel.setLayout(new GridLayout(3, 2, 10, 10));

        JButton btnGetCollections = new JButton("Get Collection Names");
        JButton btnGetDocs = new JButton("Get Array Docs");
        JButton btnCreateMessages = new JButton("Create Messages Collection");
        JButton btnCount = new JButton("Count");
        JButton btnCountSpring = new JButton("Count Spring");
        JButton btnClear = new JButton("Clear Output");

        buttonPanel.add(btnGetCollections);
        buttonPanel.add(btnGetDocs);
        buttonPanel.add(btnCreateMessages);
        buttonPanel.add(btnCount);
        buttonPanel.add(btnCountSpring);
        buttonPanel.add(btnClear);

        add(buttonPanel, BorderLayout.SOUTH);

        // Connect to MongoDB Atlas
        connectToMongo();

        // Button actions
        btnGetCollections.addActionListener(e -> getCollectionNames());
        btnGetDocs.addActionListener(e -> getArrayDocs());
        btnCreateMessages.addActionListener(e -> createMessagesCollection());
        btnCount.addActionListener(e -> countMessages());
        btnCountSpring.addActionListener(e -> countSpringMessages());
        btnClear.addActionListener((ActionEvent e) -> outputArea.setText(""));
    }

    private void connectToMongo() {
        try {
            // Set MONGODB_URI to your MongoDB Atlas URI (defaults to a local server)
            String uri = System.getenv().getOrDefault("MONGODB_URI", "mongodb://localhost:27017");

            mongoClient = MongoClients.create(uri);
            database = mongoClient.getDatabase("prac8db");
            facebookCollection = database.getCollection("facebook");
            messagesCollection = database.getCollection("messages");

            outputArea.append("✅ Connected to MongoDB Atlas (prac8db)\n");
        } catch (Exception e) {
            outputArea.append("❌ Error connecting to MongoDB: " + e.getMessage() + "\n");
        }
    }

    private void getCollectionNames() {
        try {
            outputArea.append("\n=== COLLECTION NAMES ===\n");
            for (String name : database.listCollectionNames()) {
                outputArea.append(" - " + name + "\n");
            }
        } catch (Exception e) {
            outputArea.append("❌ Error listing collections: " + e.getMessage() + "\n");
        }
    }

    private void getArrayDocs() {
        try {
            List<Document> parentDocs = facebookCollection.find().into(new ArrayList<>());
            outputArea.append("\n=== FACEBOOK DOCUMENTS ===\n");

            int totalMessages = 0;
            for (Document parent : parentDocs) {
                List<Document> dataArray = (List<Document>) parent.get("data");

                if (dataArray != null) {
                    for (Document post : dataArray) {
                        totalMessages++;
                        Document from = (Document) post.get("from");
                        String name = from != null ? from.getString("name") : "N/A";
                        String id = from != null ? from.getString("id") : "N/A";
                        String message = post.getString("message");

                        outputArea.append(String.format("\nMessage %d:\n", totalMessages));
                        outputArea.append("  From: " + name + " (" + id + ")\n");
                        outputArea.append("  Message: " + message + "\n");
                        outputArea.append("----------------------------------------\n");
                    }
                }
            }
            outputArea.append("Total messages found: " + totalMessages + "\n\n");
        } catch (Exception e) {
            outputArea.append("❌ Error reading facebook data: " + e.getMessage() + "\n");
        }
    }

    private void createMessagesCollection() {
        try {
            if (messagesCollection == null) {
                messagesCollection = database.getCollection("messages");
            } else {
                messagesCollection.drop(); // start fresh
                messagesCollection = database.getCollection("messages");
            }

            int insertedCount = 0;

            for (Document parent : facebookCollection.find()) {
                List<Document> dataArray = (List<Document>) parent.get("data");
                if (dataArray != null) {
                    for (Document post : dataArray) {
                        Document from = (Document) post.get("from");
                        String message = post.getString("message");
                        if (from != null && message != null) {
                            Document newMsg = new Document("from", from)
                                    .append("message", message);
                            messagesCollection.insertOne(newMsg);
                            insertedCount++;
                        }
                    }
                }
            }

            outputArea.append("✅ Created 'messages' collection with " + insertedCount + " documents.\n");
        } catch (Exception e) {
            outputArea.append("❌ Error creating messages collection: " + e.getMessage() + "\n");
        }
    }

    private void countMessages() {
        try {
            long count = messagesCollection.countDocuments();
            outputArea.append("\n=== MESSAGE COUNT ===\n");
            outputArea.append("Total documents in 'messages': " + count + "\n");
        } catch (Exception e) {
            outputArea.append("❌ Error counting messages: " + e.getMessage() + "\n");
        }
    }

    private void countSpringMessages() {
        try {
            long count = messagesCollection.countDocuments(
                new Document("message", new Document("$regex", "(?i)(spring|september)"))
            );

            outputArea.append("\n=== SPRING/SEPTEMBER COUNT ===\n");
            outputArea.append("Documents with 'spring' or 'september': " + count + "\n");
        } catch (Exception e) {
            outputArea.append("❌ Error counting spring/september messages: " + e.getMessage() + "\n");
        }
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> new main().setVisible(true));
    }
}
