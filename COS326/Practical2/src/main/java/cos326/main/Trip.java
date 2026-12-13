package cos326.main;

import javax.persistence.*;

@Entity
public class Trip {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String tripName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "car_id")
    private Car car;

    public Trip() {}

    public Trip(String tripName) {
        this.tripName = tripName;
    }

    public Long getId() { return id; }
    public String getTripName() { return tripName; }
    public void setTripName(String tripName) { this.tripName = tripName; }

    public Car getCar() { return car; }
    public void setCar(Car car) { this.car = car; }
}
