#include <iostream>
int x = 5;

int f( int x )
{
  int g = 9 ;
  return( g );
};

int main()
{
  int x = 7 ;
  x = f( x ) ;
  std::cout << x << std::endl;
  return 0;
}
