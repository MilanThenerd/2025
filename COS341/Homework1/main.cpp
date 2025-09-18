#include <iostream>
#include <vector>

struct Token
{
  std::string type;
  std::string value;
};

std::vector<Token> tokenize(std::string input)
{
  std::vector<Token> tokens;

  size_t realWorldPos = 0;
  size_t currentPos = 0;
  while (realWorldPos <= input.size())
  {
    char currentLetter = input.at(realWorldPos);
    currentPos = realWorldPos;
    if (isalpha(currentLetter))
    {
      // check keyword
      // check if
      std::string buffer;
      if (currentPos < input.size() - 2)
      {
        buffer.push_back(currentLetter);
        buffer.push_back(input.at(currentPos + 1));
      }
      if (buffer == "if")
      {
        tokens.push_back(Token({.type = "KEYWORD", .value = buffer}));
        realWorldPos += 2;
        continue;
      }
      buffer.clear();

      // check else
      if (currentPos < input.size() - 4)
      {
        buffer.push_back(currentLetter);
        buffer.push_back(input.at(currentPos + 1));
        buffer.push_back(input.at(currentPos + 2));
        buffer.push_back(input.at(currentPos + 3));
      }
      if (buffer == "else")
      {
        tokens.push_back(Token({.type = "KEYWORD", .value = buffer}));
        realWorldPos += 4;
        continue;
      }
      buffer.clear();

      // check variable
      while (currentPos < input.size())
      {
        buffer.push_back(input.at(currentPos));
        currentPos++;
        if (buffer.size() > 1 && buffer.at(buffer.size() - 1) == '.')
        {
          //check for decimal in number after variable
          buffer.pop_back();
          currentPos -= 2;
          break;
        }
        if (buffer.size() > 1 && isdigit(buffer.at(buffer.size() - 2)) && isalpha(buffer.at(buffer.size() - 1)) > 0)
        {
          //check for alphabet letter after digits
          buffer.pop_back();
          currentPos -= 2;
          break;
        }
      }
      realWorldPos = currentPos;
      tokens.push_back(Token({.type = "VARIABLE", .value = buffer}));
      buffer.clear();
    }
    else if (isdigit(currentLetter) || currentLetter == '.')
    {
      //check digit
      std::string buffer;
      int decimalCount = 0;
      bool hasDigitBeforeDecimal = false;
      bool hasDigitAfterDecimal = false;
      bool seenDecimal = false;

      while (currentPos < input.size())
      {
        char c = input.at(currentPos);

        if (isdigit(c))
        {
          buffer.push_back(c);
          if (!seenDecimal)
          {
            hasDigitBeforeDecimal = true;
          }
          else
          {
            hasDigitAfterDecimal = true;
          }
        }
        else if (c == '.')
        {
          decimalCount++;
          if (decimalCount > 1)
          {
            break;
          }
          seenDecimal = true;
          buffer.push_back(c);
        }
        else
        {
          currentPos--;
          break;
        }
        currentPos++;
      }
      bool isValid = true;
      if (decimalCount > 0 && (!hasDigitBeforeDecimal || !hasDigitAfterDecimal))
      {
        isValid = false;
      }
      if (decimalCount == 0 && buffer.empty())
      {
        isValid = false;
      }
      if (isValid)
      {
        //check last letter being non zero and backtracking
        while(hasDigitAfterDecimal && buffer.at(buffer.size() - 1) == '0')
        {
          buffer.pop_back();
          currentPos -= 2;
        }
        //check if last letter is comma
        if(buffer.at(buffer.size() - 1) == '.')
        {
          std::cerr << "Lexical Error\n"; 
          tokens.clear(); 
          return tokens;
        }
        //check if its only 0
        if(buffer.size() == 1 && buffer.at(0) == '0')
        {
          std::cerr << "Lexical Error\n"; 
          tokens.clear(); 
          return tokens;
        }
        //check if it has no decimal values
        if(buffer.size() > 1 && buffer.at(0) == '0' && buffer.at(1) != '.')
        {
          std::cerr << "Lexical Error\n"; 
          tokens.clear(); 
          return tokens;
        }

        tokens.push_back(Token({.type = "NUMBER", .value = buffer}));
        buffer.clear();
      }
      else
      {
        std::cerr << "Lexical Error\n";  
        tokens.clear();
        break;
      }
      realWorldPos = currentPos;
    }
    else
    {
      std::cerr << "Lexical Error\n";  
      tokens.clear();
      break;
    }
    realWorldPos++;
  }
  return tokens;
}

int main()
{
  //std::string tutorInput = "123if123var112if5.5var5else5.5varifelseman123if5.1var5v";
  //std::string tutorInput = "0.0051330120.312031205110.0123505123010.231";
  std::string tutorInput = "0.00010001";
  std::vector<Token> tokens = tokenize(tutorInput);

  if(tokens.size() > 0)
  {
    std::cout << "Identified:\n";
    for (auto t : tokens)
    {
      std::cout << t.type << " : " << t.value << std::endl;
    }
  }
}
