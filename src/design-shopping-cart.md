title: Design a shopping cart
sum: Put in, change, take out, and then the price. Discounts as small rules, one lock for two open tabs, and the question which price counts.
words: shopping cart basket item quantity discount coupon percent buy one get one free price snapshot total checkout abandoned strategy observer low level design
code: cart cart
---
Every online shop has a cart. You put things in, change the number, enter a voucher, see a total. It looks like a list with a sum. The interviewer waits for two questions from you: "**which price counts if it changes?**" and "**how will new kinds of discounts come in?**"

> ex: The order slip at the bakery|You write on a slip: 3 rolls, 1 bread. You cross out the 3 and write 5. As long as the slip is in your hand, you may change everything. The moment you hand it over the counter, it is an order. From then on nobody changes the slip, and the baker starts to work.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} The same thing twice? | "Then the number goes up." | a map from product to line, not a list
{hot} The price changes while it is in the cart. Which one counts? | "The one from the moment when it was put in." | the line keeps its own price
{hot} Which discounts are there? | "Percent, fixed amount, buy 2 get 1 free. New ones every month." | a rule as an object
{good} Several vouchers at once? | "One. The last one counts." | one field, not a list
{good} Is there a limit? | "At most 10 pieces of each product." | one check in one place
{hot} What happens after ordering? | "The cart can never change again." | two states
{warm} Stock, payment, delivery? | "Not here." | see [Online shop](design-online-shop.html)
::

## Name
::cells What is in the cart
row product: tea, cup, honey
row line: 3 × 4.50:ok, 1 × 12.00:ok, 2 × 6.00:ok
row amount: 13.50, 12.00, 12.00
note: Sum 37.50. The price in the line was copied when the product was put in.
::

A `Line` has a product, a number and **its own copy of the price**. If the shop makes tea more expensive at noon, Anna's cart from the morning still says 4.50. Such a copy is called a **snapshot**. If the interviewer wants it the other way round, always the newest price, the line would only keep the product and ask for the price. Both can be right. Not asking is wrong.

## Draw
::uml The classes
Cart:hl@0,0 | - lines: Map of name to Line | - discount: Discount | - ordered: boolean | + add(product, n) | + setCount(product, n) | + use(discount) | + total(): int | + order(): Order
record Line:ok@1.7,0 | + product: name | + price: int | + count: int
interface Discount:new@0,1.9 | + off(lines): int
PercentOff@0,3.2
AmountOff@1,3.2
BuyTwoGetOne@2.1,3.2
record Order@1.7,1.6 | + lines: List | + total: int
Cart *--> 0..* Line
Cart --> 1 Discount: asks
Cart ..> Order: makes
PercentOff ..|> Discount
AmountOff ..|> Discount
BuyTwoGetOne ..|> Discount
::

A discount rule gets **all lines**, not only the sum. "Buy 2, get 1 free" must know how many cups there are. If you give the rule only the sum, this wish will break your design.

::stack Three rules for the same cart: 4 tea, 1 cup, 1 honey, 36.00
cols: rule | what it looks at | takes off | to pay
{tcp} PercentOff 10 | the sum | 3.60 | 32.40
{tcp} AmountOff 5.00 | nothing | 5.00 | 31.00
{hot} BuyTwoGetOne tea | **the number** of tea, 4 / 3 = 1 free | 4.50 | 31.50
::

::state The life of a cart
s:start@0,0 | OPEN:hl@1,0 | ORDERED:ok@3,0 | LEFT:dim@3,1.2
s > OPEN
OPEN > ORDERED: order
OPEN > LEFT: 30 days nothing
LEFT > OPEN: customer comes back
::

## Write
```java
import java.util.*;

record Product(String name, int price) { }              // cents
record Line(String product, int price, int count) {
    int amount() { return price * count; }
}
record Order(List<Line> lines, int off, int total) { }

interface Discount { int off(Collection<Line> lines); }

record PercentOff(int percent) implements Discount {
    public int off(Collection<Line> lines) {
        return lines.stream().mapToInt(Line::amount).sum() * percent / 100;
    }
}
record AmountOff(int cents) implements Discount {
    public int off(Collection<Line> lines) { return cents; }
}
record BuyTwoGetOne(String product) implements Discount {
    public int off(Collection<Line> lines) {
        return lines.stream().filter(l -> l.product().equals(product))
            .mapToInt(l -> l.count() / 3 * l.price()).sum();
    }
}

class Cart {
    private static final int MAX = 10;
    private final Map<String, Line> lines = new LinkedHashMap<>();      // by product name
    private Discount discount = new AmountOff(0);       // "no discount" is also a rule
    private boolean ordered = false;

    synchronized void add(Product p, int count) {
        Line old = lines.getOrDefault(p.name(), new Line(p.name(), p.price(), 0));
        put(new Line(p.name(), old.price(), old.count() + count));
    }
    synchronized void setCount(String product, int count) {
        Line old = lines.get(product);
        if (old == null) throw new IllegalArgumentException("not in the cart: " + product);
        put(new Line(product, old.price(), count));
    }
    synchronized void use(Discount d) { checkOpen(); discount = d; }

    synchronized int total() { return sum() - off(); }

    synchronized Order order() {
        checkOpen();
        if (lines.isEmpty()) throw new IllegalStateException("the cart is empty");
        ordered = true;
        return new Order(List.copyOf(lines.values()), off(), total());
    }
    private void put(Line line) {
        checkOpen();
        if (line.count() < 0 || line.count() > MAX)
            throw new IllegalArgumentException("only 0 to " + MAX + " pieces");
        if (line.count() == 0) lines.remove(line.product());
        else lines.put(line.product(), line);
    }
    private int sum() { return lines.values().stream().mapToInt(Line::amount).sum(); }
    private int off() {                                 // the total is never below 0
        return Math.min(discount.off(lines.values()), sum());
    }
    private void checkOpen() {
        if (ordered) throw new IllegalStateException("already ordered");
    }
}
```
```python
from collections.abc import Collection
from dataclasses import dataclass
from threading import RLock, Thread
from typing import Protocol

@dataclass(frozen=True)
class Product:
    name: str
    price: int                  # cents

@dataclass(frozen=True)
class Line:
    product: str
    price: int
    count: int

    def amount(self) -> int:
        return self.price * self.count

@dataclass(frozen=True)
class Order:
    lines: tuple[Line, ...]
    off: int
    total: int

class Discount(Protocol):
    def off(self, lines: Collection[Line]) -> int: ...

@dataclass(frozen=True)
class PercentOff:
    percent: int

    def off(self, lines: Collection[Line]) -> int:
        return sum(l.amount() for l in lines) * self.percent // 100

@dataclass(frozen=True)
class AmountOff:
    cents: int

    def off(self, lines: Collection[Line]) -> int:
        return self.cents

@dataclass(frozen=True)
class BuyTwoGetOne:
    product: str

    def off(self, lines: Collection[Line]) -> int:
        return sum(l.count // 3 * l.price for l in lines if l.product == self.product)

class Cart:
    MAX = 10

    def __init__(self) -> None:
        self._lines: dict[str, Line] = {}           # by product name
        self._discount: Discount = AmountOff(0)     # "no discount" is also a rule
        self._ordered = False
        self._lock = RLock()

    def add(self, p: Product, count: int) -> None:
        with self._lock:
            old = self._lines.get(p.name, Line(p.name, p.price, 0))
            self._put(Line(p.name, old.price, old.count + count))

    def set_count(self, product: str, count: int) -> None:
        with self._lock:
            if product not in self._lines:
                raise ValueError(f"not in the cart: {product}")
            self._put(Line(product, self._lines[product].price, count))

    def use(self, d: Discount) -> None:
        with self._lock:
            self._check_open()
            self._discount = d

    def total(self) -> int:
        with self._lock:
            return self._sum() - self._off()

    def order(self) -> Order:
        with self._lock:
            self._check_open()
            if not self._lines:
                raise ValueError("the cart is empty")
            self._ordered = True
            return Order(tuple(self._lines.values()), self._off(), self.total())

    def _put(self, line: Line) -> None:
        self._check_open()
        if not 0 <= line.count <= self.MAX:
            raise ValueError(f"only 0 to {self.MAX} pieces")
        if line.count == 0:
            del self._lines[line.product]
        else:
            self._lines[line.product] = line

    def _sum(self) -> int:
        return sum(l.amount() for l in self._lines.values())

    def _off(self) -> int:                          # the total is never below 0
        return min(self._discount.off(self._lines.values()), self._sum())

    def _check_open(self) -> None:
        if self._ordered:
            raise ValueError("already ordered")
```

Every change goes through **one** private method, `put`. So the limit of 10 and the check "still open" stand in one place. And "no discount" is a discount of 0. Then the field is never empty and no `if` is needed. This trick is the [Null object](null-object.html).

```java
Product tea = new Product("tea", 450), cup = new Product("cup", 1200);
Cart cart = new Cart();
cart.add(tea, 3);
cart.add(cup, 1);
cart.add(new Product("honey", 600), 2);
System.out.println("total " + cart.total());
cart.add(new Product("tea", 990), 1);               // the shop has a new price
cart.setCount("honey", 1);
System.out.println("total " + cart.total());
cart.use(new PercentOff(10));
System.out.println("10 percent off: " + cart.total());
cart.use(new AmountOff(9999));
System.out.println("big voucher: " + cart.total());
cart.use(new BuyTwoGetOne("tea"));
System.out.println("one tea free: " + cart.total());
try { cart.add(cup, 10); }
catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }
System.out.println("ordered for " + cart.order().total());
try { cart.add(cup, 1); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }

int full = 0;
for (int i = 0; i < 300; i++) {
    Cart shared = new Cart();
    Runnable tab = () -> { for (int n = 0; n < 5; n++) shared.add(tea, 1); };
    Thread one = new Thread(tab), two = new Thread(tab);
    one.start(); two.start();
    one.join(); two.join();
    if (shared.total() == 10 * 450) full++;
}
System.out.println("two tabs, 10 pieces in " + full + " of 300 carts");
```
```python
tea, cup = Product("tea", 450), Product("cup", 1200)
cart = Cart()
cart.add(tea, 3)
cart.add(cup, 1)
cart.add(Product("honey", 600), 2)
print("total", cart.total())
cart.add(Product("tea", 990), 1)                    # the shop has a new price
cart.set_count("honey", 1)
print("total", cart.total())
cart.use(PercentOff(10))
print("10 percent off:", cart.total())
cart.use(AmountOff(9999))
print("big voucher:", cart.total())
cart.use(BuyTwoGetOne("tea"))
print("one tea free:", cart.total())
try:
    cart.add(cup, 10)
except ValueError as error:
    print(error)
print("ordered for", cart.order().total)
try:
    cart.add(cup, 1)
except ValueError as error:
    print(error)

def tab(shared: Cart) -> None:
    for _ in range(5):
        shared.add(tea, 1)

full = 0
for _ in range(300):
    shared = Cart()
    tabs = [Thread(target=tab, args=(shared,)) for _ in range(2)]
    for t in tabs:
        t.start()
    for t in tabs:
        t.join()
    full += shared.total() == 10 * 450
print(f"two tabs, 10 pieces in {full} of 300 carts")
```
```text
total 3750
total 3600
10 percent off: 3240
big voucher: 0
one tea free: 3150
only 0 to 10 pieces
ordered for 3150
already ordered
two tabs, 10 pieces in 300 of 300 carts
```

## Change: two tabs and one button
Anna has the shop open on the phone and on the laptop. Both work on the same cart.

::lanes Order and add in the same moment
x: 0, 1, 2, 3, 4
lane Laptop :: 0-1 order:ok; 1-2 cart is closed:ok
lane Phone :: 0-2 waits; 2-4 add cup, already ordered:hot
mark 2: the order has exactly what was paid
::

One lock per cart. Without it the cup could slip in **after** the total was computed and **before** the order was made. Then Anna gets a cup that nobody paid.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Two vouchers together | a new rule `BestOf(a, b)` or `Both(a, b)` that contains rules, see [Composite](composite.html)
{good} "20 percent only from 50.00 on" | a rule around a rule, see [Decorator](decorator.html)
{good} Tell the customer about new prices | a method that compares each line with the price of today
{tcp} A cart before the log in | the cart has an id. At the log in, two carts are joined with `add`
{warm} Mail after 3 days: "you forgot something" | a job that looks for old open carts
::

## How to say it
> "The cart is a map from product to a line, and a line keeps the price from the moment it was put in. A discount is a strategy that sees all lines, so rules like buy two, get one free are possible. All changes go through one private method that checks the limit and that the cart is still open. Ordering closes the cart and gives back an order that cannot change. One lock per cart protects against two open tabs."

## The official words
| They say | It means |
| **Checkout** | The step from the cart to the order |
| **Coupon** | Another word for a voucher |
| **Line item** | One line: product, number and price |
| **Abandoned cart** | A cart that was filled and never ordered |
| **Strategy pattern** | The discount rule as an object that can be exchanged |
| **Immutable** | It cannot be changed any more, such as the order |

!! Ask which price counts. Then copy it into the line (snapshot) or do not.
!! A discount rule gets all lines, not only the sum.
!! After the order the cart is closed. The order is a new object that never changes.

?? Why is the cart a map and not a list?
The same product twice should be one line with a higher number. With the product as key this comes by itself.
?? What is a price snapshot?
A copy of the price from the moment when the product was put into the cart. Later changes in the shop do not touch it.
?? Why does the discount rule get the lines and not the sum?
Rules like "buy 2, get 1 free" need to know the product and the number. From the sum alone you cannot work that out.
?? How do you say "no discount" without null?
With a rule that takes off 0. The cart always has a rule and always asks it. That is a null object.
?? Two tabs: one orders, one adds a cup. What must never happen?
That the cup is in the order but not in the price. A lock on the cart puts the two actions in order, and after the order every change is refused.
