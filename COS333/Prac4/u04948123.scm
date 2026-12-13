#lang racket

(define (DoublePositivesAbsNegativesStripZeros list )
  (if(null? list)
  `()
  (let ((current (car list))
       (rest (cdr list)))
       (if (zero? current)
       (DoublePositivesAbsNegativesStripZeros rest)
       (if (and (real? current) (negative? current))
           (cons (abs current) (DoublePositivesAbsNegativesStripZeros rest))
           (cons (* current 2) (DoublePositivesAbsNegativesStripZeros rest)))
           ))))


(DoublePositivesAbsNegativesStripZeros`())
(DoublePositivesAbsNegativesStripZeros`(1 2 3))
(DoublePositivesAbsNegativesStripZeros`(0 2 -2 3 -3 4 0 -6))
