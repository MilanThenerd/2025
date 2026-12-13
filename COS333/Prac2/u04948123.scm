#lang racket

(define (cylinderArea r h)
  (if (or (<= r 0) (<= h 0))
      0
      (let ((pi (/ 22 7)))
        (+ (* 2 pi r h) (* 2 pi r r)))))

(define (addPositiveEvenValues lst)
  (if (null? lst)
      0
     (let ((current (car lst))
           (rest (cdr lst)))
       (if (and (positive? current) (even? current))
           (+ current (addPositiveEvenValues rest))  
           (addPositiveEvenValues rest)))))


(define (getEveryThirdElement lst [count 1])
  (if (null? lst)
      '()
      (if (= count 3)
          (cons (car lst) (getEveryThirdElement (cdr lst) 1))
          (getEveryThirdElement (cdr lst) (+ count 1)))))


(cylinderArea 3.2 2.1)

(addPositiveEvenValues '())
(addPositiveEvenValues '(-8 0 7))
(addPositiveEvenValues '(3 4 0 -8 6))

(getEveryThirdElement '())
(getEveryThirdElement '(a b))
(getEveryThirdElement '(a b c d e f g))