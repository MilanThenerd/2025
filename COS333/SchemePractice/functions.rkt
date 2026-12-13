#lang racket

(define (factorial x)
  (if (<= x 1)
      1
     (* x (factorial (- x 1)))))


(define (fib x)
  (cond
    [(= x 0) 0]
    [(= x 1) 1]
    [else (+ (fib (- x 1)) (fib(- x 2)))]))


(define (sum lst)
  (cond
    [(null? lst) 0]
    [else (+ (car lst) (sum (cdr lst)))]))


(define (length lst)
  (cond
    [(null? lst) 0]
    [else (+ 1 (length (cdr lst)))]))


(define (even n)
  (if (= (modulo n 2) 0)
      #t
      #f))

(define (contains x lst)
  (cond
    [(null? lst) #f]
    [(equal? (car lst) x) #t]
    [else (contains x (cdr lst))]))
    


(factorial 5)

(fib 6)

(sum '(1 2 3 4))

(length '(A B C D E F))

(even 2)

(contains 'A '(B C D E F))