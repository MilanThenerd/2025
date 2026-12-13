package cos326.main;

import javax.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
public class Car {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    @OneToMany(mappedBy = "car", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Trip> trips = new ArrayList<>();

    public Car() {}

    public Car(String name) {
        this.name = name;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public List<Trip> getTrips() { return trips; }

    public void addTrip(Trip trip) {
        trips.add(trip);
        trip.setCar(this);
    }

    public void removeTrip(Trip trip) {
        trips.remove(trip);
        trip.setCar(null);
    }
}
