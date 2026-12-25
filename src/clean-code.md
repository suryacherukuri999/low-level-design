title: Clean code in the interview: ten habits
sum: The same program twice, once messy and once clean. With the small habits that cost no time and make a big difference.
words: clean code naming magic numbers small methods early return boolean flag parameters comments constants private fields exceptions readability god class smell refactoring
code: messy clean clean
---
The interviewer reads your code while you write it. They do not have much time, and they do not know what is in your head. *Clean code* means: somebody else understands it at the first reading. You do not need more time for it, only **habits**.

> ex: A recipe for a friend|"Put 200 in, wait, then X, then the other thing at 180." You understand your own note. Your friend does not. "Heat the oven to 180 degrees. Mix 200 g of flour with two eggs." Same cake, and now everybody can bake it.

## The messy version
What does this method do? Give yourself one minute.

```java
import java.util.*;

class Mgr {
    List<int[]> l = new ArrayList<>();
    int proc(int t, int d, boolean f, String s) {
        int x = 0;
        if (t > 0) {
            if (d > 0) {
                x = t * 60;
                if (f) {
                    x = x + 500;
                }
                if (s != null) {
                    if (s.equals("m")) {
                        x = x - x * 10 / 100;
                    } else if (s.equals("s")) {
                        x = x - x * 20 / 100;
                    }
                }
            } else {
                return -1;
            }
        } else {
            return -1;
        }
        l.add(new int[] {t, x});
        return x;
    }
}

System.out.println(new Mgr().proc(30, 1, true, "m"));
```
```python
class Mgr:
    def __init__(self) -> None:
        self.l: list[tuple[int, int]] = []

    def proc(self, t: int, d: int, f: bool, s: str | None) -> int:
        x = 0
        if t > 0:
            if d > 0:
                x = t * 60
                if f:
                    x = x + 500
                if s is not None:
                    if s == "m":
                        x = x - x * 10 // 100
                    elif s == "s":
                        x = x - x * 20 // 100
            else:
                return -1
        else:
            return -1
        self.l.append((t, x))
        return x

print(Mgr().proc(30, 1, True, "m"))
```
```text
2070
```

It works. It calculates the price of a repair: 60 cents a minute, 5 euros more for express, 10 percent less for members, 20 for students. But nobody would guess that. And `d` is not used for anything except a check.

## The clean version
```java
import java.util.*;

enum Customer {
    GUEST(0), MEMBER(10), STUDENT(20);
    final int discountPercent;
    Customer(int discountPercent) { this.discountPercent = discountPercent; }
}
enum Speed { NORMAL, EXPRESS }

class RepairPrice {
    private static final int CENTS_PER_MINUTE = 60;
    private static final int EXPRESS_FEE = 500;

    static int cents(int minutes, Speed speed, Customer customer) {
        if (minutes <= 0) throw new IllegalArgumentException("minutes must be positive");
        int full = minutes * CENTS_PER_MINUTE + expressFee(speed);
        return full - full * customer.discountPercent / 100;
    }
    private static int expressFee(Speed speed) {
        return speed == Speed.EXPRESS ? EXPRESS_FEE : 0;
    }
}
```
```python
from enum import Enum, auto
from typing import Final

class Customer(Enum):
    GUEST = 0
    MEMBER = 10
    STUDENT = 20

    @property
    def discount_percent(self) -> int:
        return self.value

class Speed(Enum):
    NORMAL = auto()
    EXPRESS = auto()

CENTS_PER_MINUTE: Final = 60
EXPRESS_FEE: Final = 500

def repair_price(minutes: int, speed: Speed, customer: Customer) -> int:
    """The price in cents."""
    if minutes <= 0:
        raise ValueError("minutes must be positive")
    full = minutes * CENTS_PER_MINUTE + _express_fee(speed)
    return full - full * customer.discount_percent // 100

def _express_fee(speed: Speed) -> int:
    return EXPRESS_FEE if speed is Speed.EXPRESS else 0
```

```java
System.out.println(RepairPrice.cents(30, Speed.EXPRESS, Customer.MEMBER));
System.out.println(RepairPrice.cents(30, Speed.NORMAL, Customer.GUEST));
```
```python
print(repair_price(30, Speed.EXPRESS, Customer.MEMBER))
print(repair_price(30, Speed.NORMAL, Customer.GUEST))
```
```text
2070
1800
```

Same result. But now the calculation is only a few short lines, and you can read them aloud.

::stack What was changed, and why
cols: before | after | the habit
{hot} `proc`, `t`, `x`, `l` | `cents`, `minutes`, `full` | names say what it is
{hot} `60`, `500`, `10` | `CENTS_PER_MINUTE`, `EXPRESS_FEE` | no numbers without a name
{warm} `true` | `Speed.EXPRESS` | no yes/no parameters
{warm} `"m"`, `"s"` | `Customer.MEMBER` | fixed lists are enums
{warm} `return -1` | an exception | errors are not numbers
{tcp} four levels of `if` | one check at the start | leave early
{tcp} a list that nobody needs | gone | no code for "perhaps later"
::

## The habits, one by one
**1. Names say what it is.** A class is a noun (`RepairOrder`), a method starts with a verb (`pickUp`), a yes/no question starts with *is* or *has* (`isLate`). Can you say the line on the phone? "If the order is ready" is good. "If o dot flg" is not.

::cells Bad names and better ones
row bad: data:hot, flag:hot, doIt():hot, list2:hot, tmp:hot
row better: openOrders:ok, isExpress:ok, pickUp():ok, readyOrders:ok, oldStatus:ok
::

**2. One method, one thing.** If you can put an "and" into its name, split it. Ten to fifteen lines are a good size.

**3. Leave early.** Check the bad cases at the top and go. Then the good way stands at the left edge, not five steps deep.

::cells Nested: the work stands three steps deep
row line 1: if minutes ok
row line 2: :gap, if order found
row line 3: :gap, :gap, if paid
row line 4: :gap, :gap, :gap, the work:hot
::

::cells Leave early: the work stands at the left edge
row line 1: no minutes? stop
row line 2: no order? stop
row line 3: not paid? stop
row line 4: the work:ok
::

**4. No numbers and texts without a name.** `if (days > 14)`: why 14? `if (days > MAX_LOAN_DAYS)` explains itself, and there is only one place to change it.

**5. No yes/no parameters.** What does `park(car, true)` mean? Use an enum, or two methods.

**6. Everything private at first.** Open only what others need. Do not write getters and setters for every field: ask the object to do the work ([Encapsulation](encapsulation.html)).

**7. Never return null for a list, never -1 for an error.** An empty list, an `Optional`, or an exception with a good text.

**8. Do not repeat.** If the same three lines come a second time, make a method ([DRY](dry.html)).

**9. Comments say why, not what.** `i++ // add one` is noise. `// the maker needs 2 s to cool down` is gold. Better than a comment is a good name.

**10. Order in the class.** Constants, fields, constructor, public methods, private helpers. The reader finds the important things at the top.

## One class, one job
::uml The class that does everything, and its parts
OrderManager:bad@0,0.6 | !+ checkInput(text) | !+ calculatePrice(order) | !+ saveToFile(order) | !+ sendMail(order) | !+ printReport()
Commands:ok@1.9,0 | + run(line)
RepairPrice:ok@3.3,0 | + cents(...)
OrderStore:ok@1.9,1.2 | + save(order)
MailSender:ok@3.3,1.2 | + send(to, text)
::

Words such as *Manager*, *Helper*, *Util* or *Data* in a class name are a warning sign. They often mean: "I did not know where to put it."

## What matters most when time is short?
::bars Where a reader stumbles first (a feeling, not a measurement)
bad names | 5 | 5 | hot
one method with 60 lines | 4 | 4 | hot
numbers without names | 3 | 3 | warm
deep nesting | 3 | 3 | warm
missing blank lines | 1 | 1 | good
::

If you are in a hurry, make it work first, then say: "This method is too long, I would split it into check, calculate and save." The interviewer knows then that you see it.

::steps Two minutes before the end
Read your code from top to bottom | once, quickly | 40 s
Rename the worst two names | the editor does it for you | 30 s
Give the numbers a name | constants at the top | 30 s
Remove dead code and print lines | what is not used, goes | 20 s
::

> warn: Clean does not mean many|Twelve interfaces with one implementation each are not clean, they are fog. Clean code is code that is easy to read. Take the smallest number of classes in which each has one clear job.

> tip: Read your code aloud|While you type, say the line: "If the order is not ready, stop here." If you stumble over your own words, the name is wrong.

## The official words
| They say | It means |
| **Magic number** | A bare number that nobody explains, such as 14 |
| **Guard clause** | A check at the top that leaves early |
| **Code smell** | A sign that something may be wrong, such as a method with 60 lines |
| **God class** | One class that does everything |
| **Refactoring** | Making the code better inside, while it still does the same |
| **Boolean flag** | A yes or no parameter, such as `true` in `park(car, true)` |

!! Names, small methods and early returns make the biggest difference.
!! Numbers get names, fixed lists become enums, errors become exceptions.
!! Comments say why. The what is said by good names.

?? What is wrong with the call `park(car, true)`?
Nobody knows what true means. Use an enum such as `Speed.EXPRESS`, or two methods with clear names.
?? What does "leave early" mean?
Check the bad cases at the start and return or throw. The main work then is not nested in many ifs.
?? When is a comment good?
When it explains why something is done, for example a rule of the outside world. What is done should be clear from the names.
?? Why is `return -1` for an error bad?
Somebody can use the -1 like a normal price. An exception cannot be overlooked.
?? What does the name OrderManager often tell you?
That the class collects several jobs. Look whether it can be split into parts with one job each.
