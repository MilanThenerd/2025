#include <iostream>
#include <cstdlib>

char next;

void S();
void PROG();
void ASSIGN();
void VAR();
void TERM();
void OP();
void WHILE();
void COND();

void syntax_error()
{
  std::cout << "syntax error\n";
  std::exit(0);
}

void matchConsume(char c)
{
  if (next != c)
    syntax_error();
  if (c == '$')
    return;
  if (!(std::cin >> next))
  {
    syntax_error();
  }
}

void S()
{
  PROG();
  if (next == '$')
  {
    std::cout << "accept\n";
    std::exit(0);
  }
  else
  {
    syntax_error();
  }
}

void PROG()
{
  if (next == 'a' || next == 'b' || next == 'c')
  {
    ASSIGN();
  }
  else if (next == 'w')
  {
    WHILE();
  }
  else
  {
    syntax_error();
  }
}

void ASSIGN()
{
  VAR();
  matchConsume('=');
  TERM();
  matchConsume(';');
}

void VAR()
{
  if (next == 'a' || next == 'b' || next == 'c')
  {
    char consumed = next;
    if (!(std::cin >> next))
    {
      syntax_error();
    }
    (void)consumed;
  }
  else
  {
    syntax_error();
  }
}

void TERM()
{
  if (next == 'a' || next == 'b' || next == 'c')
  {
    VAR();
  }
  else if (next == '(')
  {
    matchConsume('(');
    TERM();
    OP();
    TERM();
    matchConsume(')');
  }
  else
  {
    syntax_error();
  }
}

void OP()
{
  if (next == '+' || next == '<')
  {
    if (!(std::cin >> next))
      syntax_error();
  }
  else
  {
    syntax_error();
  }
}

void WHILE()
{
  if (next == 'w')
  {
    if (!(std::cin >> next))
      syntax_error();
    COND();
    matchConsume('{');
    PROG();
    matchConsume('}');
  }
  else
  {
    syntax_error();
  }
}

void COND()
{
  matchConsume('(');
  TERM();
  OP();
  TERM();
  matchConsume(')');
}

int main()
{
  if (!(std::cin >> next))
  {
    syntax_error();
  }

  S();

  syntax_error();
  return 0;
}
