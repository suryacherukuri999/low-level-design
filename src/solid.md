title: SOLID: five rules, one idea
sum: A first tour through the five letters with one small pizza shop, before each letter gets its own lesson.
words: solid principles overview five principles srp ocp lsp isp dip uncle bob robert martin
code: bad good good
---
**SOLID** is a word made of five first letters. Each letter is a rule for classes. Robert C. Martin collected the rules around the year 2000, and Michael Feathers found the word for them. Interviewers love to ask about it, but the five rules have only **one goal: when a wish changes, you should have to touch as little old code as possible.**

> ex: A good kitchen|Each drawer has one job. A new machine is plugged in, nobody drills into the wall. A cup from another shop fits under the machine. Children get a small knife, not the whole knife block. And the recipe says "an oven", not "the oven of the Miller family".

::stack The five letters
cols: Letter | Rule | In simple words
{tcp} S | [Single responsibility](srp.html) | One class, one reason to change
{good} O | [Open for new things, closed for changes](ocp.html) | Add a class instead of opening old ones
{eth} L | [Liskov substitution](lsp.html) | A child must work wherever the parent works
{warm} I | [Interface segregation](isp.html) | Small promises instead of one giant one
{plain} D | [Dependency inversion](dip.html) | Depend on promises, not on concrete things
::

## The patient: a pizza shop in one class
```java
class PizzaShop {
    String order(String pizza, String pay) {
        int cents = pizza.equals("cheese") ? 800 : 950;
        String how;
        if (pay.equals("cash")) how = "put " + cents + " into the till";
        else if (pay.equals("card")) how = "charge card " + cents;
        else throw new IllegalArgumentException(pay);
        String receipt = "<p>" + pizza + ": " + cents + "</p>";
        return how + " / " + receipt + " / saved in file orders.txt";
    }
}

System.out.println(new PizzaShop().order("cheese", "card"));
```
```python
class PizzaShop:
    def order(self, pizza: str, pay: str) -> str:
        cents = 800 if pizza == "cheese" else 950
        if pay == "cash":
            how = f"put {cents} into the till"
        elif pay == "card":
            how = f"charge card {cents}"
        else:
            raise ValueError(pay)
        receipt = f"<p>{pizza}: {cents}</p>"
        return f"{how} / {receipt} / saved in file orders.txt"

print(PizzaShop().order("cheese", "card"))
```
```text
charge card 800 / <p>cheese: 800</p> / saved in file orders.txt
```

Twelve lines, and it works. We now let five wishes arrive, one after the other, and see what each letter says.

## S: one job for each class
**Wish:** the receipt should look nicer. You open the class and are suddenly standing next to the code that takes money. One wrong key, and nobody can pay. Prices, paying, receipts and storing have different reasons to change, so they become different classes.

::uml S: four jobs, four classes
PizzaShop:hl@1.1,0 | + order(pizza, pay)
Menu@0,1 | + price(pizza) | Payment@0.75,1 | + pay(cents) | Receipt:new@1.5,1 | + text(...) | OrderBook@2.25,1 | + save(...)
PizzaShop --> Menu
PizzaShop --> Payment
PizzaShop --> Receipt
PizzaShop --> OrderBook
::

## O: new things without opening old ones
**Wish:** pay by phone. In the old class you would add one more `else if`. If paying is an interface, "phone" is a new class and nothing else changes.

::uml O: the phone arrives as a new class
interface Payment:dim@1,0 | + pay(cents): String
Cash:dim@0,1 | Card:dim@1,1 | Phone:new@2,1 | + pay(cents): String
Cash ..|> Payment
Card ..|> Payment
+ Phone ..|> Payment
::

## L: the child must not surprise
**Wish:** vouchers. Somebody writes `Voucher` as a payment, but it throws an error for everything above 20 euros. The shop calls `pay(3500)`, as it always does, and crashes. A class that signs a promise must keep the **whole** promise. If it cannot, it must not sign it, or the promise must say: "may refuse".

::useq L: the shop did nothing wrong
shop: PizzaShop | pay: Card | pay2: Voucher
0>1: pay(3500)
1-->0: "charge card 3500"
0>2: pay(3500)
2-->0: error! only up to 2000
0: crash, although the shop did what it always does
::

## I: small promises
**Wish:** the kitchen gets a screen with open orders. Somebody hands it the whole shop object, with `pay`, `refund` and `closeTill`. The kitchen needs one thing: the list. Give it an interface with one method.

::uml I: each user sees only what it needs
KitchenScreen@0,0 | Till@2,0
interface OpenOrders:new@0,1 | + open(): List | interface CashDesk@2,1 | + pay(cents) | + refund(cents) | + closeTill()
PizzaShop@1,2
KitchenScreen --> OpenOrders
Till --> CashDesk
PizzaShop ..|> OpenOrders
PizzaShop ..|> CashDesk
::

## D: depend on promises
**Wish:** store the orders in a database instead of a file. If the shop itself writes `new FileOrderBook("orders.txt")`, it must be opened. If it only knows an interface `OrderBook` and gets the object from outside, you change one line at the place where the program starts.

::uml D: both sides look at the promise in the middle
PizzaShop:hl@0,0 | - book: OrderBook
interface OrderBook:ok@1.2,0 | + save(line)
FileBook@0.8,1 | DatabaseBook:new@1.8,1
PizzaShop --> OrderBook
FileBook ..|> OrderBook
DatabaseBook ..|> OrderBook
::

## The shop after the cure
```java
import java.util.*;

interface Payment { String pay(int cents); }
interface OrderBook { void save(String line); }

class Card implements Payment {
    @Override public String pay(int cents) { return "charge card " + cents; }
}
class Phone implements Payment {
    @Override public String pay(int cents) { return "phone pays " + cents; }
}
class MemoryBook implements OrderBook {
    final List<String> lines = new ArrayList<>();
    @Override public void save(String line) { lines.add(line); }
}
class Menu {
    private final Map<String, Integer> prices = Map.of("cheese", 800, "mushroom", 950);
    int price(String pizza) {
        Integer cents = prices.get(pizza);
        if (cents == null) throw new IllegalArgumentException("no " + pizza + " today");
        return cents;
    }
}

class NewPizzaShop {
    private final Menu menu;
    private final OrderBook book;
    NewPizzaShop(Menu menu, OrderBook book) { this.menu = menu; this.book = book; }

    String order(String pizza, Payment payment) {
        int cents = menu.price(pizza);
        String done = payment.pay(cents);
        book.save(pizza + " " + cents);
        return done;
    }
}
```
```python
from abc import ABC, abstractmethod

class Payment(ABC):
    @abstractmethod
    def pay(self, cents: int) -> str: ...

class OrderBook(ABC):
    @abstractmethod
    def save(self, line: str) -> None: ...

class Card(Payment):
    def pay(self, cents: int) -> str:
        return f"charge card {cents}"

class Phone(Payment):
    def pay(self, cents: int) -> str:
        return f"phone pays {cents}"

class MemoryBook(OrderBook):
    def __init__(self) -> None:
        self.lines: list[str] = []

    def save(self, line: str) -> None:
        self.lines.append(line)

class Menu:
    _prices = {"cheese": 800, "mushroom": 950}

    def price(self, pizza: str) -> int:
        if pizza not in self._prices:
            raise ValueError(f"no {pizza} today")
        return self._prices[pizza]

class NewPizzaShop:
    def __init__(self, menu: Menu, book: OrderBook) -> None:
        self._menu = menu
        self._book = book

    def order(self, pizza: str, payment: Payment) -> str:
        cents = self._menu.price(pizza)
        done = payment.pay(cents)
        self._book.save(f"{pizza} {cents}")
        return done
```

```java
MemoryBook book = new MemoryBook();
NewPizzaShop shop = new NewPizzaShop(new Menu(), book);
System.out.println(shop.order("cheese", new Phone()));
System.out.println(shop.order("mushroom", new Card()));
System.out.println(book.lines.size() + " orders saved");
```
```python
book = MemoryBook()
shop = NewPizzaShop(Menu(), book)
print(shop.order("cheese", Phone()))
print(shop.order("mushroom", Card()))
print(f"{len(book.lines)} orders saved")
```
```text
phone pays 800
charge card 950
2 orders saved
```

## Five wishes, how much old code is opened?
::cells Before and after
row Wish: nicer receipt, pay by phone, vouchers, kitchen screen, database
row Before: PizzaShop:hot, PizzaShop:hot, PizzaShop:hot, PizzaShop:hot, PizzaShop:hot
row After: Receipt:ok, new class:new, new class:new, new promise:new, start line:ok
note: before, every wish opens the class that takes the money
::

## Rules, not laws
SOLID makes more classes. For a script of 40 lines that is nonsense. Use the letters when something **hurts**: a class is opened for every wish, a test needs a real database, a child class throws "not supported". The [KISS](kiss.html) rule stays the older sister of all five.

> tip: How to remember them|**S**plit it. **O**nly add. **L**et children behave. **I**ntroduce small promises. **D**epend on them.

## The official words
| They say | It means |
| **SRP (single responsibility principle)** | The S: one class, one reason to change |
| **LSP (Liskov substitution principle)** | The L: a child works wherever the parent works |
| **ISP (interface segregation principle)** | The I: small promises instead of one giant one |
| **DIP (dependency inversion principle)** | The D: depend on promises, not on details |
| **Uncle Bob** | The nickname of Robert C. Martin |

!! SOLID has one goal: a new wish should touch as little old code as possible.
!! S splits by reason to change, O adds instead of editing, L keeps promises, I makes them small, D points all arrows at them.
!! I use the letters where change really happens. A small stable class can stay as simple as it is.

?? What do the five letters stand for?
Single responsibility, open-closed, Liskov substitution, interface segregation, dependency inversion.
?? What is the common goal of all five?
A change should touch as little existing code as possible, so that it is quick and does not break other things.
?? Paying by phone is added as a new class and no old class changes. Which letter is that?
O, the open-closed principle.
?? A child class throws "not supported" for a method of its parent. Which letter is broken?
L, Liskov substitution. Often I is also part of the problem: the promise was too big.
?? When should you not apply SOLID strictly?
In small programs and stable classes where nothing changes. There it only adds files.
