package cos326.main;

import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.Font;
import java.awt.GridLayout;
import java.util.List;
import javax.persistence.EntityManager;
import javax.persistence.EntityManagerFactory;
import javax.persistence.Persistence;
import javax.swing.BorderFactory;
import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JButton;
import javax.swing.JLabel;
import javax.swing.JOptionPane;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.border.EmptyBorder;

public class UI extends javax.swing.JFrame 
{
    
    private static EntityManagerFactory emf = Persistence.createEntityManagerFactory("objectdb:$objectdb/db/car_trips.odb");
    
    public UI() {
        initComponents();
        //clearDatabase();
        mainPanel.addChangeListener(e -> {
            if (mainPanel.getSelectedComponent() == ListPanel) {
                loadTrips("");
            }
        });
    }
    
    private void clearDatabase() {
        EntityManager em = emf.createEntityManager();

        try {
            em.getTransaction().begin();

            // Delete trips first (due to foreign key constraint)
            em.createQuery("DELETE FROM Trip").executeUpdate();

            // Then delete cars
            em.createQuery("DELETE FROM Car").executeUpdate();

            em.getTransaction().commit();
            JOptionPane.showMessageDialog(this, "Database cleared successfully.");
        } catch (Exception e) {
            if (em.getTransaction().isActive()) {
                em.getTransaction().rollback();
            }
            JOptionPane.showMessageDialog(this, "Error clearing database: " + e.getMessage());
            e.printStackTrace();
        } finally {
            em.close();
        }
    }

    
    private void loadTrips(String carName) {
        EntityManager em = emf.createEntityManager();

        try {
            List<Trip> trips;

            if (carName == null || carName.isBlank()) {
                trips = em.createQuery("SELECT t FROM Trip t", Trip.class).getResultList();
            } else {
                trips = em.createQuery(
                    "SELECT t FROM Trip t WHERE LOWER(t.car.name) LIKE :carName ORDER BY t.car.name", Trip.class)
                    .setParameter("carName", "%" + carName.toLowerCase() + "%")
                    .getResultList();
            }

            JPanel container = new JPanel();
            container.setLayout(new BoxLayout(container, BoxLayout.Y_AXIS));
            container.setBorder(new EmptyBorder(10, 10, 10, 10));
            container.setBackground(Color.WHITE);

            for (Trip trip : trips) {
                JPanel tripPanel = new JPanel(new BorderLayout());
                tripPanel.setPreferredSize(new Dimension(400, 80));
                tripPanel.setMaximumSize(new Dimension(Integer.MAX_VALUE, 80));
                tripPanel.setBorder(BorderFactory.createLineBorder(Color.GRAY, 1));
                tripPanel.setBackground(new Color(240, 240, 240));
                tripPanel.setAlignmentX(LEFT_ALIGNMENT);

                JPanel textPanel = new JPanel(new GridLayout(2, 1));
                textPanel.setOpaque(false);

                JLabel tripLabel = new JLabel("Trip: " + trip.getTripName());
                tripLabel.setFont(new Font("Arial", Font.BOLD, 14));

                String name = trip.getCar() != null ? trip.getCar().getName() : "Unknown";
                JLabel carLabel = new JLabel("Car: " + name);
                carLabel.setFont(new Font("Arial", Font.PLAIN, 13));

                textPanel.add(tripLabel);
                textPanel.add(carLabel);

                JButton deleteBtn = new JButton("Delete");
                deleteBtn.addActionListener(e -> {
                    EntityManager innerEm = emf.createEntityManager();
                    try {
                        innerEm.getTransaction().begin();

                        Trip managedTrip = innerEm.find(Trip.class, trip.getId());
                        Car car = managedTrip.getCar();

                        int option = JOptionPane.showOptionDialog(
                            this,
                            "Delete entire car and all trips associated with it?\n"
                            + "Or just this trip?",
                            "Delete Options",
                            JOptionPane.YES_NO_CANCEL_OPTION,
                            JOptionPane.QUESTION_MESSAGE,
                            null,
                            new String[]{"Delete Car and Trips", "Delete Trip", "Cancel"},
                            "Cancel"
                        );

                        if (option == 0 && car != null) {
                            innerEm.remove(car); // Cascade deletes trips
                        } 
                        else if (option == 1) {
                            car.removeTrip(managedTrip); // Orphan removal deletes trip
                            innerEm.merge(car); // Update persistence context
                        }

                        innerEm.getTransaction().commit();
                        loadTrips(""); // Refresh UI

                    } catch (Exception ex) {
                        if (innerEm.getTransaction().isActive()) {
                            innerEm.getTransaction().rollback();
                        }
                        ex.printStackTrace();
                        JOptionPane.showMessageDialog(this, "Error deleting: " + ex.getMessage());
                    } finally {
                        innerEm.close();
                    }
                });


                tripPanel.add(textPanel, BorderLayout.CENTER);
                tripPanel.add(deleteBtn, BorderLayout.EAST);

                container.add(Box.createVerticalStrut(10));
                container.add(tripPanel);
            }

            scrollPanel.setViewportView(container);
            scrollPanel.revalidate();
            scrollPanel.repaint();

        } catch (Exception e) {
            JOptionPane.showMessageDialog(this, "Error loading trips: " + e.getMessage());
            e.printStackTrace();
        } finally {
            em.close();
        }
    }


    @SuppressWarnings("unchecked")
    // <editor-fold defaultstate="collapsed" desc="Generated Code">//GEN-BEGIN:initComponents
    private void initComponents() {

        mainPanel = new javax.swing.JTabbedPane();
        CreatePanel = new javax.swing.JPanel();
        jLabel1 = new javax.swing.JLabel();
        CarNameTF = new javax.swing.JTextField();
        jLabel2 = new javax.swing.JLabel();
        TripNameTF = new javax.swing.JTextField();
        saveBtn = new javax.swing.JButton();
        ListPanel = new javax.swing.JPanel();
        scrollPanel = new javax.swing.JScrollPane();
        searchTF = new javax.swing.JTextField();
        searchButton = new javax.swing.JButton();

        setDefaultCloseOperation(javax.swing.WindowConstants.EXIT_ON_CLOSE);

        jLabel1.setText("Car Name");

        jLabel2.setText("Trip Name");

        saveBtn.setText("Save");
        saveBtn.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                saveBtnActionPerformed(evt);
            }
        });

        javax.swing.GroupLayout CreatePanelLayout = new javax.swing.GroupLayout(CreatePanel);
        CreatePanel.setLayout(CreatePanelLayout);
        CreatePanelLayout.setHorizontalGroup(
            CreatePanelLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(javax.swing.GroupLayout.Alignment.TRAILING, CreatePanelLayout.createSequentialGroup()
                .addContainerGap(javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                .addComponent(saveBtn)
                .addGap(55, 55, 55))
            .addGroup(CreatePanelLayout.createSequentialGroup()
                .addGap(33, 33, 33)
                .addGroup(CreatePanelLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(jLabel1)
                    .addComponent(CarNameTF, javax.swing.GroupLayout.PREFERRED_SIZE, 100, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addGap(104, 104, 104)
                .addGroup(CreatePanelLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addComponent(jLabel2)
                    .addComponent(TripNameTF, javax.swing.GroupLayout.PREFERRED_SIZE, 100, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addContainerGap(185, Short.MAX_VALUE))
        );
        CreatePanelLayout.setVerticalGroup(
            CreatePanelLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(CreatePanelLayout.createSequentialGroup()
                .addGap(52, 52, 52)
                .addGroup(CreatePanelLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.BASELINE)
                    .addComponent(jLabel1)
                    .addComponent(jLabel2))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(CreatePanelLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.BASELINE)
                    .addComponent(CarNameTF, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(TripNameTF, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED, 202, Short.MAX_VALUE)
                .addComponent(saveBtn)
                .addGap(30, 30, 30))
        );

        mainPanel.addTab("Create", CreatePanel);

        searchButton.setText("Search");
        searchButton.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                searchButtonActionPerformed(evt);
            }
        });

        javax.swing.GroupLayout ListPanelLayout = new javax.swing.GroupLayout(ListPanel);
        ListPanel.setLayout(ListPanelLayout);
        ListPanelLayout.setHorizontalGroup(
            ListPanelLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addComponent(scrollPanel, javax.swing.GroupLayout.DEFAULT_SIZE, 522, Short.MAX_VALUE)
            .addGroup(javax.swing.GroupLayout.Alignment.TRAILING, ListPanelLayout.createSequentialGroup()
                .addContainerGap()
                .addComponent(searchButton)
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                .addComponent(searchTF, javax.swing.GroupLayout.PREFERRED_SIZE, 234, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addGap(174, 174, 174))
        );
        ListPanelLayout.setVerticalGroup(
            ListPanelLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(javax.swing.GroupLayout.Alignment.TRAILING, ListPanelLayout.createSequentialGroup()
                .addGap(0, 13, Short.MAX_VALUE)
                .addGroup(ListPanelLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.BASELINE)
                    .addComponent(searchTF, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)
                    .addComponent(searchButton))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.UNRELATED)
                .addComponent(scrollPanel, javax.swing.GroupLayout.PREFERRED_SIZE, 303, javax.swing.GroupLayout.PREFERRED_SIZE))
        );

        mainPanel.addTab("List", ListPanel);

        javax.swing.GroupLayout layout = new javax.swing.GroupLayout(getContentPane());
        getContentPane().setLayout(layout);
        layout.setHorizontalGroup(
            layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(layout.createSequentialGroup()
                .addComponent(mainPanel, javax.swing.GroupLayout.PREFERRED_SIZE, 522, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addGap(0, 0, Short.MAX_VALUE))
        );
        layout.setVerticalGroup(
            layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(layout.createSequentialGroup()
                .addComponent(mainPanel, javax.swing.GroupLayout.PREFERRED_SIZE, 386, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addGap(0, 0, Short.MAX_VALUE))
        );

        pack();
    }// </editor-fold>//GEN-END:initComponents

    private void saveBtnActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_saveBtnActionPerformed
            EntityManager em = emf.createEntityManager();   

    String carName = CarNameTF.getText().trim();

    if (carName.isBlank()) {
        JOptionPane.showMessageDialog(null, "Car name can't be blank");
        return;
    }

    String tripName = TripNameTF.getText().trim();
    if (tripName.isBlank()) {
        JOptionPane.showMessageDialog(null, "Trip name can't be blank");
        return;
    }

    try {
        em.getTransaction().begin();

        // 1. Check if a car with the same name already exists
        List<Car> matchingCars = em.createQuery(
            "SELECT c FROM Car c WHERE c.name = :name", Car.class)
            .setParameter("name", carName)
            .getResultList();

        Car car;
        if (matchingCars.isEmpty()) {
            car = new Car(carName);
            em.persist(car);
        } else {
            car = matchingCars.get(0);
        }

        // 2. Check if a trip with the same name and car already exists
        List<Trip> existingTrips = em.createQuery(
            "SELECT t FROM Trip t WHERE t.tripName = :tripName AND t.car = :car", Trip.class)
            .setParameter("tripName", tripName)
            .setParameter("car", car)
            .getResultList();

        if (!existingTrips.isEmpty()) {
            JOptionPane.showMessageDialog(null, "This trip for the selected car already exists.");
            em.getTransaction().rollback();
            return;
        }

        // 3. Create and persist the new trip
        Trip trip = new Trip(tripName);
        trip.setCar(car);
        em.persist(trip);

        em.getTransaction().commit();

        CarNameTF.setText("");
        TripNameTF.setText("");
        JOptionPane.showMessageDialog(null, "Trip and Car saved successfully.");

    } catch (Exception ex) {
        if (em.getTransaction().isActive()) {
            em.getTransaction().rollback();
        }
        JOptionPane.showMessageDialog(null, "Error saving data: " + ex.getMessage());
        ex.printStackTrace();
    } finally {
        em.close();
    }
    }//GEN-LAST:event_saveBtnActionPerformed

    private void searchButtonActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_searchButtonActionPerformed
        loadTrips(searchTF.getText().trim());
    }//GEN-LAST:event_searchButtonActionPerformed


    public static void main(String args[]) {
        java.awt.EventQueue.invokeLater(new Runnable() {
            public void run() {
                new UI().setVisible(true);
            }
        });
    }

    // Variables declaration - do not modify//GEN-BEGIN:variables
    private javax.swing.JTextField CarNameTF;
    private javax.swing.JPanel CreatePanel;
    private javax.swing.JPanel ListPanel;
    private javax.swing.JTextField TripNameTF;
    private javax.swing.JLabel jLabel1;
    private javax.swing.JLabel jLabel2;
    private javax.swing.JTabbedPane mainPanel;
    private javax.swing.JButton saveBtn;
    private javax.swing.JScrollPane scrollPanel;
    private javax.swing.JButton searchButton;
    private javax.swing.JTextField searchTF;
    // End of variables declaration//GEN-END:variables
}
