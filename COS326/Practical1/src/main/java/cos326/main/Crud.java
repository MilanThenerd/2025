package cos326.main;

import java.util.List;
import javax.persistence.EntityManager;
import javax.persistence.EntityManagerFactory;
import javax.persistence.Persistence;
import javax.persistence.TypedQuery;
import javax.swing.JOptionPane;

public class Crud 
{
     private static EntityManagerFactory emf = Persistence.createEntityManagerFactory("objectdb:$objectdb/db/cars.odb");
     
     public List<Car> Search(String search)
     {
      EntityManager em = emf.createEntityManager();
      List<Car> results = null;
        try {
            TypedQuery<Car> q = em.createQuery(
                "SELECT c FROM Car c WHERE LOWER(c.registrationNumber) LIKE LOWER(:term) OR LOWER(c.make) LIKE LOWER(:term) OR LOWER(c.model) LIKE LOWER(:term)", Car.class);
            q.setParameter("term", "%" + search + "%");

            results = q.getResultList();
        } catch (Exception ex) {
            throw ex;
        } finally {
            em.close();
            return results;
        }
    }
     
    public void Delete(String registrationNumber)
    {
        EntityManager em = emf.createEntityManager();
        try {
            em.getTransaction().begin();
            Car car = em.find(Car.class, registrationNumber);
            if (car != null) {
                em.remove(car);
                em.getTransaction().commit();
            }
        } catch (Exception ex) {
            if (em.getTransaction().isActive()) {
                em.getTransaction().rollback();
            }
            throw ex;
        } finally {
            em.close();
        }
    }
    
    public void Create(Car car)
    {
        EntityManager em = emf.createEntityManager();
        try {
            em.getTransaction().begin();
            em.persist(car);
            em.getTransaction().commit();
        } catch (Exception ex) {
            throw ex;
        } finally {
            em.close();
        }
    }
    
    public double Average()
    {
        double total = 0;
        EntityManager em = emf.createEntityManager();
        try {
            TypedQuery<Car> q = em.createQuery(
                "SELECT c FROM Car c", Car.class);

            List<Car> results = q.getResultList();
            if (!results.isEmpty()) {
                for (Car car : results) {
                   total += car.getTopSpeed();
                }
                total /= results.size();
                return total;
            }
        } catch (Exception ex) {
            throw ex;
        } finally {
            em.close();
            return total;
        }
    }
}

