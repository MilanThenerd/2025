package main;

import org.neo4j.driver.*;
import org.neo4j.driver.exceptions.ServiceUnavailableException;

import javax.swing.*;
import java.awt.*;
import java.awt.event.ActionEvent;

public class main extends JFrame {
    private JTextArea outputArea;
    private Driver driver;
    private Session session;

    // Update these with your Neo4j connection details
    private static final String URI = "neo4j://localhost:7687";
    private static final String USERNAME = "neo4j";
    private static final String PASSWORD = System.getenv().getOrDefault("NEO4J_PASSWORD", "password"); // set NEO4J_PASSWORD
    private static final String DATABASE = "prac10neo4jb"; // Specify your database name

    public main() {
        setTitle("COS326 Practical 10");
        setSize(800, 600);
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setLayout(new BorderLayout());

        // Output area
        outputArea = new JTextArea();
        outputArea.setEditable(false);
        outputArea.setFont(new Font("Monospaced", Font.PLAIN, 12));
        add(new JScrollPane(outputArea), BorderLayout.CENTER);

        // Buttons
        JPanel buttonPanel = new JPanel();
        buttonPanel.setLayout(new GridLayout(2, 3, 10, 10));

        JButton btnConnect = new JButton("Connect to Neo4j");
        JButton btnCountPersons = new JButton("Count Person Nodes");
        JButton btnCountFollows = new JButton("Count Follows per Person");
        JButton btnFindChains = new JButton("Find FOLLOWS Chains");
        JButton btnClear = new JButton("Clear Output");

        buttonPanel.add(btnConnect);
        buttonPanel.add(btnCountPersons);
        buttonPanel.add(btnCountFollows);
        buttonPanel.add(btnFindChains);
        buttonPanel.add(btnClear);

        add(buttonPanel, BorderLayout.SOUTH);

        // Button actions
        btnConnect.addActionListener(e -> connectToNeo4j());
        btnCountPersons.addActionListener(e -> countPersonNodes());
        btnCountFollows.addActionListener(e -> countFollowsPerPerson());
        btnFindChains.addActionListener(e -> findFollowsChains());
        btnClear.addActionListener((ActionEvent e) -> outputArea.setText(""));
    }

    private void connectToNeo4j() {
        try {
            outputArea.append("\n=== CONNECTING TO NEO4J ===\n");
            outputArea.append("Connecting to database: " + DATABASE + "\n");
            
            // Create driver instance
            driver = GraphDatabase.driver(URI, AuthTokens.basic(USERNAME, PASSWORD));
            
            // Test connection with a simple transaction, specifying the database
            try (Session testSession = driver.session(SessionConfig.forDatabase(DATABASE))) {
                String result = testSession.writeTransaction(tx -> {
                    Result r = tx.run("RETURN 'Connection successful' as message");
                    return r.single().get("message").asString();
                });
                
                outputArea.append("✅ " + result + " to database: " + DATABASE + "\n");
                outputArea.append("✅ Neo4j Driver initialized successfully\n");
                
                // Create a session for future queries with the specified database
                session = driver.session(SessionConfig.forDatabase(DATABASE));
                
            } catch (Exception e) {
                outputArea.append("❌ Connection test failed: " + e.getMessage() + "\n");
                outputArea.append("   Please check if database '" + DATABASE + "' exists and is running\n");
                if (driver != null) {
                    driver.close();
                }
            }
            
        } catch (ServiceUnavailableException e) {
            outputArea.append("❌ Cannot connect to Neo4j at " + URI + "\n");
            outputArea.append("   Make sure Neo4j is running and the bolt protocol is enabled\n");
        } catch (Exception e) {
            outputArea.append("❌ Error connecting to Neo4j: " + e.getMessage() + "\n");
        }
    }

    private void countPersonNodes() {
        if (!checkConnection()) return;
        
        try {
            outputArea.append("\n=== COUNTING PERSON NODES ===\n");
            
            // Using transaction for the query
            String result = session.writeTransaction(tx -> {
                Result r = tx.run("MATCH (p:Person) RETURN count(p) as personCount");
                return r.single().get("personCount").toString();
            });
            
            outputArea.append("✅ Total number of person nodes in the network: " + result + "\n");
            
        } catch (Exception e) {
            outputArea.append("❌ Error counting person nodes: " + e.getMessage() + "\n");
        }
    }

    private void countFollowsPerPerson() {
        if (!checkConnection()) return;
        
        try {
            outputArea.append("\n=== COUNTING FOLLOWS PER PERSON (TOP 100) ===\n");
            
            // Using transaction for the query
            session.readTransaction(tx -> {
                Result result = tx.run(
                    "MATCH (p:Person)-[r:FOLLOWS]->(f:Person) " +
                    "RETURN p.name as person, count(r) as followsCount " +
                    "ORDER BY followsCount DESC " +
                    "LIMIT 100"
                );
                
                outputArea.append(String.format("%-30s | %s\n", "Person", "Follows Count"));
                outputArea.append("-".repeat(50) + "\n");
                
                int count = 0;
                while (result.hasNext()) {
                    // Use fully qualified class name to avoid ambiguity
                    org.neo4j.driver.Record record = result.next();
                    String person = record.get("person").asString();
                    long followsCount = record.get("followsCount").asLong();
                    outputArea.append(String.format("%-30s | %d\n", person, followsCount));
                    count++;
                }
                
                outputArea.append("\n✅ Displayed " + count + " results (showing top 100)\n");
                return null;
            });
            
        } catch (Exception e) {
            outputArea.append("❌ Error counting follows per person: " + e.getMessage() + "\n");
        }
    }

    private void findFollowsChains() {
        if (!checkConnection()) return;
        
        try {
            outputArea.append("\n=== FINDING FOLLOWS CHAINS (p1→p2→p3) ===\n");
            
            // Using transaction for the query
            session.readTransaction(tx -> {
                Result result = tx.run(
                    "MATCH (p1:Person)-[:FOLLOWS]->(p2:Person)-[:FOLLOWS]->(p3:Person) " +
                    "RETURN p1.name as person1, p2.name as person2, p3.name as person3 " +
                    "LIMIT 100"
                );
                
                outputArea.append(String.format("%-20s → %-20s → %-20s\n", 
                    "Person 1", "Person 2", "Person 3"));
                outputArea.append("-".repeat(70) + "\n");
                
                int chainCount = 0;
                while (result.hasNext()) {
                    // Use fully qualified class name to avoid ambiguity
                    org.neo4j.driver.Record record = result.next();
                    String p1 = record.get("person1").asString();
                    String p2 = record.get("person2").asString();
                    String p3 = record.get("person3").asString();
                    outputArea.append(String.format("%-20s → %-20s → %-20s\n", p1, p2, p3));
                    chainCount++;
                }
                
                outputArea.append("\n✅ Found " + chainCount + " FOLLOWS chains\n");
                return null;
            });
            
        } catch (Exception e) {
            outputArea.append("❌ Error finding FOLLOWS chains: " + e.getMessage() + "\n");
        }
    }


    private boolean checkConnection() {
        if (driver == null || session == null) {
            outputArea.append("\n❌ Please connect to Neo4j first using the 'Connect to Neo4j' button\n");
            return false;
        }
        
        try {
            // Verify the connection is still alive
            session.run("RETURN 1").consume();
            return true;
        } catch (Exception e) {
            outputArea.append("\n❌ Connection lost. Please reconnect to Neo4j.\n");
            return false;
        }
    }

    @Override
    public void dispose() {
        // Clean up resources when window closes
        if (session != null) {
            session.close();
        }
        if (driver != null) {
            driver.close();
        }
        super.dispose();
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            main app = new main();
            app.setVisible(true);
        });
    }
}